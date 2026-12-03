require('dotenv').config();
const mqtt = require('mqtt');
const logger = require('./logger');
const SCREENS = require('./screens.json');
const redis = require('./redis-client');
const redisFunctions = require('./redis-functions');
const profiles = require('./modules/profile-manager/service');
const catalog = require('./modules/application-catalog/catalog');

const MQTT_CLIENT_ID = 'aop-core';
const MQTT_CONNECT_TIMEOUT_MS = 4000;
const USER_LOAD_ATTEMPTS = 5;
const USER_LOAD_STEP_MS = 2000;
const ABSOLUTE_URL = /^https?:\/\//;
// Where the media of the Persistent Media Player comes from: the
// initialMediaURL of the launch (BpAFR-11) or tlm/media (BpAFR-10).
const MEDIA_SOURCE = {
    none: '',
    initial: 'initial',
    signaled: 'signaled',
};

// The screens of the interface layer, each at the URL of the component it
// implements.
const GUI = {
    app_catalogue: SCREENS.applicationCatalog,
    profile_chooser: SCREENS.profileManager,
    profile_creator: SCREENS.profileManagerNew,
    bootstrap_app: SCREENS.bootstrapApplication,
    epg: SCREENS.epg,
    ecg: SCREENS.ecg,
    access_panel: SCREENS.accessPanel,
};

const TOPICS = {
    current_user: 'aop/currentUser',
    removed_user: 'aop/removedUser',
    current_service: 'aop/currentService',
    gui_layer: 'aop/display/layers/rxgui',
    pmplayer_url: 'aop/display/layers/video/url',
    pmplayer_size: 'aop/display/layers/video/size',
    graphics_layer: 'aop/display/layers/graphics',
    tuned: 'tlm/tuned',
    media: 'tlm/media',
    graphics_application: 'aop/application-lifecycle-manager/graphics-application',
    end_request: 'aop/application-lifecycle-manager/end-request',
    client_blocked: 'aop/access-panel/client-blocked',
};

const DATA = {
    // The screen of the interface layer and the one before it; component is
    // true while the screen is one a component published.
    rxgui: {
        current: '',
        previous: '',
        component: false,
    },
    // Application in the graphics layer, as aop-application-lifecycle-manager
    // publishes it: { serviceContextId, appId, origin, url }, or null for
    // the Bootstrap Application.
    graphicsApp: null,
    currentUser: '',
    // globalServiceId of the service in use, and its entry in the
    // Application Catalog: { serviceContextId, bam, serviceId, bsid,
    // configuration }, serviceId being the key of the SLS topics and
    // configuration the one of its SLT Service element (ATSC A/331, 6.3).
    currentService: '',
    currentEntry: undefined,
    serviceMetadata: {},
    // The media of the tuned service that aop-cc publishes, { serviceId,
    // url }, or null; and where the played media comes from.
    media: null,
    mediaSource: MEDIA_SOURCE.none,
};

// Handler of each subscribed topic filter.
const handlers = new Map([
    [TOPICS.current_user, loadCurrentUser],
    [TOPICS.current_service, loadCurrentService],
    [TOPICS.media, loadMedia],
    [TOPICS.graphics_application, loadGraphicsApplication],
    [TOPICS.gui_layer, loadInterfaceScreen],
]);

function setDisplayGui(screen) {
    client.publish(TOPICS.gui_layer, screen);
    DATA.rxgui.previous = DATA.rxgui.current;
    DATA.rxgui.current = screen;
    DATA.rxgui.component = false;
}

// A screen of the interface layer published by a component: an absolute
// URL. The screens of the platform are paths (GUI) and come back here from
// setDisplayGui; they are ignored.
function loadInterfaceScreen(screen) {
    if (!ABSOLUTE_URL.test(screen) || screen === DATA.rxgui.current) {
        return;
    }
    if (!DATA.rxgui.component) {
        DATA.rxgui.previous = DATA.rxgui.current;
    }
    DATA.rxgui.current = screen;
    DATA.rxgui.component = true;
}

// With a screen of a component in the interface layer, goes back to the
// screen before it; true if it did.
function closeComponentScreen() {
    if (!DATA.rxgui.component) {
        return false;
    }
    setDisplayGui(DATA.rxgui.previous);
    return true;
}

// The client lost its authorization in the history of authorizations
// (C.4.2.2): tv3ws releases its resources (C.4.4). Published after the
// write in storage.
function announceClientBlocked(clientId) {
    client.publish(TOPICS.client_blocked, clientId);
}

// Goes back to the screen before the one on the interface layer.
function showPreviousScreen() {
    setDisplayGui(DATA.rxgui.previous);
}

// The profile chooser runs WITHOUT an active service: clears the retained
// aop/currentService. A Redis failure rejects.
async function showProfileManager() {
    await unsetCurrentService();
    setDisplayGui(GUI.profile_chooser);
}

// The media source of the Persistent Media Player; empty stops it.
function setVideoURL(url = '') {
    client.publish(TOPICS.pmplayer_url, url);
}

function setVideoSize(top = '0', left = '0', width = '100%', height = '100%') {
    client.publish(TOPICS.pmplayer_size, JSON.stringify({ top, left, width, height }));
}

// Writes lastAccess and session:current-user before aop/currentUser: if
// storage fails, the change does not happen and the error is thrown.
async function setCurrentUser(uid) {
    const id = uid.toString();
    await profiles.touchLastAccess(id);
    await redisFunctions.sessionUser(id);
    DATA.currentUser = id;
    client.publish(TOPICS.current_user, id, { retain: true });
}

function getCurrentUser() {
    return DATA.currentUser;
}

// A profile already removed from storage: removing the current one leaves
// session:current-user and aop/currentUser empty until the choice in the
// chooser; the removal goes to aop/removedUser, and the platform goes back
// to the profile chooser. A Redis failure rejects.
async function profileRemoved(uid) {
    if (uid === DATA.currentUser) {
        await redisFunctions.sessionUser('');
        DATA.currentUser = '';
        client.publish(TOPICS.current_user, '', { retain: true });
    }
    client.publish(TOPICS.removed_user, uid);
    setDisplayGui(GUI.profile_chooser);
}

// sid is the globalServiceId. The session (Table C.8) is written before
// aop/currentService is published, with the serviceName and serviceId of the
// catalog entry; the SLS topics are the ones of that serviceId. A service
// outside the catalog has neither, nor SLS. A Redis failure rejects, with
// nothing published.
async function setCurrentService(sid) {
    const tunedAt = new Date();
    const serviceContextId = sid.toString();
    DATA.currentService = serviceContextId;
    DATA.currentEntry = undefined;
    const entry = await catalog.service(serviceContextId);
    await redisFunctions.sessionService(sessionFields(serviceContextId, entry));
    if (DATA.currentService !== serviceContextId) {
        return;
    }
    client.publish(TOPICS.current_service, serviceContextId, { retain: true });
    DATA.currentEntry = entry;
    if (!entry) {
        logger.error(`[tuning] ${DATA.currentService} is not in the Application Catalog: it is not tuned`);
        return;
    }
    publishTuning(entry, tunedAt);
}

// The session is cleared before aop/currentService is emptied; a Redis
// failure rejects, with nothing changed.
async function unsetCurrentService() {
    await redisFunctions.sessionServiceClear();
    client.publish(TOPICS.current_service, '', { retain: true });
    client.publish(TOPICS.tuned, '', { retain: true });
    DATA.currentService = '';
    DATA.currentEntry = undefined;
    DATA.serviceMetadata = {};
    DATA.mediaSource = MEDIA_SOURCE.none;
}

// { serviceContextId, bam, serviceId, bsid, configuration } of the current
// service, from the Application Catalog, or undefined.
function getCurrentService() {
    return DATA.currentEntry;
}

// The broadcaster application in the graphics layer, or null.
function getGraphicsApp() {
    return DATA.graphicsApp;
}

function getServiceSLS() {
    return DATA.serviceMetadata;
}

// With a broadcaster application in the graphics layer, asks
// aop-application-lifecycle-manager to end it (the Bootstrap Application
// returns by loadGraphicsApplication); without one, shows the information
// of the Bootstrap Application.
function openServiceInfo() {
    if (DATA.graphicsApp) {
        const request = { serviceContextId: DATA.graphicsApp.serviceContextId, appId: DATA.graphicsApp.appId };
        client.publish(TOPICS.end_request, JSON.stringify(request));
        return;
    }
    if (DATA.rxgui.current === '') {
        openBootstrapInfo();
    }
}

function openBootstrapInfo() {
    setDisplayGui(`${GUI.bootstrap_app}?mode=info`);
}

// Boot and MQTT path: a base without profiles gets the default profile, and
// without a current profile, the first one is; after that, only the choice
// in the chooser sets it. Retries and logs.
async function loadUserData(attempt = 1) {
    try {
        await profiles.ensureDefaultProfile();
        const registered = await profiles.listProfiles();
        if (registered.length > 0 && !DATA.currentUser) {
            await setCurrentUser(registered[0].id);
        }
    } catch (err) {
        // Redis may be slow to start: retry, with backoff.
        if (attempt < USER_LOAD_ATTEMPTS) {
            const delay = attempt * USER_LOAD_STEP_MS;
            logger.info(`Loading users from Redis failed (attempt ${attempt}/${USER_LOAD_ATTEMPTS}, `
                + `retry in ${delay}ms): ${err.message}`);
            setTimeout(() => loadUserData(attempt + 1), delay);
        } else {
            logger.error(`Gave up loading users from Redis after ${attempt} attempts: ${err.message}`);
        }
    }
}

// tlm/tuned: the service of the Bootstrap Application instance and the instant
// it became the current service.
function publishTuning(entry, tunedAt) {
    const tuning = { serviceId: entry.serviceId, rfChannelId: entry.bsid, tunedAt: tunedAt.toISOString() };
    client.publish(TOPICS.tuned, JSON.stringify(tuning), { retain: true });
}

// Writes lastAccess on every change of the current user, including one that
// arrives on aop/currentUser. The echo of its own publication is ignored;
// the retained message received at boot counts as an access.
function loadCurrentUser(message) {
    const uid = message.toString();
    if (uid === DATA.currentUser) {
        return;
    }
    DATA.currentUser = uid;
    profiles.touchLastAccess(uid).catch((err) => {
        logger.error(`[profiles] failed to write lastAccess of ${uid}: ${err.message}`);
    });
}

// The retained service at boot: its catalog entry is read again, and the
// session is rewritten from it.
async function loadCurrentService(message) {
    const sid = message.toString();
    if (sid === DATA.currentService) {
        return;
    }
    DATA.currentService = sid;
    DATA.currentEntry = undefined;
    if (!sid) {
        return;
    }
    const entry = await catalog.service(sid);
    await redisFunctions.sessionService(sessionFields(sid, entry));
    if (DATA.currentService === sid) {
        DATA.currentEntry = entry;
    }
}

// tlm/media: the media of the tuned service, which aop-cc publishes; it
// plays when the signaled media was chosen. One that does not decode counts
// as none.
function loadMedia(message) {
    DATA.media = null;
    if (message) {
        try {
            DATA.media = JSON.parse(message);
        } catch (err) {
            logger.error(`[media] tlm/media ignored: ${err.message}`);
        }
    }
    if (DATA.mediaSource === MEDIA_SOURCE.signaled) {
        setVideoURL(signaledMediaURL());
    }
}

// BpAFR-11: the initialMediaURL of the launch plays, and tlm/media is not
// followed.
function playInitialMedia(url) {
    DATA.mediaSource = MEDIA_SOURCE.initial;
    setVideoURL(url);
}

// BpAFR-10: the media signaled for the current service plays, and follows
// tlm/media.
function playSignaledMedia() {
    DATA.mediaSource = MEDIA_SOURCE.signaled;
    setVideoURL(signaledMediaURL());
}

// No media plays.
function stopMedia() {
    DATA.mediaSource = MEDIA_SOURCE.none;
    setVideoURL();
}

// The URL of tlm/media when it is of the current service; otherwise empty.
function signaledMediaURL() {
    const media = DATA.media;
    const entry = DATA.currentEntry;
    if (!media || !entry || media.serviceId !== entry.serviceId) {
        return '';
    }
    return media.url;
}

// The application aop-application-lifecycle-manager put in the graphics
// layer: it replaces the Bootstrap Application, with the video in full
// screen. Empty: the application ended, and the Bootstrap Application of
// the tuned service returns in its initial state (BpAFR-08).
function loadGraphicsApplication(message) {
    if (!message) {
        const hadApp = DATA.graphicsApp !== null;
        DATA.graphicsApp = null;
        client.publish(TOPICS.graphics_layer, '');
        if (hadApp && DATA.currentEntry) {
            openBootstrapInfo();
        }
        return;
    }
    let app;
    try {
        app = JSON.parse(message);
    } catch (err) {
        logger.error(`[apps] graphics application ignored: ${err.message}`);
        return;
    }
    DATA.graphicsApp = app;
    setDisplayGui('');
    setVideoSize();
    client.publish(TOPICS.graphics_layer, app.url);
    logger.info(`[apps] ${app.appId} in the graphics layer at ${app.url}`);
}

function onConnect() {
    logger.info('Connected to MQTT broker');
    handlers.forEach((_, filter) => {
        client.subscribe(filter, { noLocal: true });
    });

    loadUserData();
}

// A handler may return a promise: its failure goes to the log.
function onMessage(topic, message) {
    for (const [filter, handler] of handlers) {
        if (mqttTopicMatch(topic, filter)) {
            Promise.resolve(handler(message.toString(), topic)).catch((err) => {
                logger.error(`[mqtt] handler of ${topic} failed: ${err.message}`);
            });
            return;
        }
    }
    logger.info(`no handler for topic ${topic}`);
}

// The fields of Table C.8 of the current service: serviceName is the appName
// of the BAM and serviceId the one of the SLT, from the catalog entry; empty
// for a service outside the catalog.
function sessionFields(serviceContextId, entry) {
    if (!entry) {
        return { serviceContextId, serviceName: '', serviceId: '' };
    }
    return { serviceContextId, serviceName: entry.bam.appName || '', serviceId: String(entry.serviceId) };
}

// Whether a topic matches a subscription filter, with + and #.
function mqttTopicMatch(topic, filter) {
    const levels = filter.split('/').map((level) => {
        if (level === '+') {
            return '[^/#+]+';
        }
        if (level === '#') {
            return '.*';
        }
        return level.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    return new RegExp(`^${levels.join('/')}$`).test(topic);
}

const client = mqtt.connect(`mqtt://${process.env.MQTT_HOST}`, {
    clientId: MQTT_CLIENT_ID,
    clean: true,
    connectTimeout: MQTT_CONNECT_TIMEOUT_MS,
});
client.on('connect', onConnect);
client.on('message', onMessage);

module.exports = {
    GUI,
    setDisplayGui,
    setVideoURL,
    setVideoSize,
    setCurrentUser,
    getCurrentUser,
    profileRemoved,
    setCurrentService,
    unsetCurrentService,
    getCurrentService,
    getServiceSLS,
    playInitialMedia,
    playSignaledMedia,
    stopMedia,
    getGraphicsApp,
    openServiceInfo,
    closeComponentScreen,
    showPreviousScreen,
    announceClientBlocked,
    showProfileManager,
    loadUserData,
};

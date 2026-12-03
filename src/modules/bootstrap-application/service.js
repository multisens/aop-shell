const core = require('../../core');
const logger = require('../../logger');
const { avatarHtml } = require('../profile-manager/avatar');
const profiles = require('../profile-manager/service');
const { escapeHtml, svgImageHtml, cssHexColor } = require('../../html');

// Colors of the <style> of the view: only the format passes (cssHexColor);
// outside it, the palette of the other AoP screens. BAM, Table 6:
// "Hexadecimal RGB color code with notation using a leading number sign (#)",
// so #RRGGBB. The genre color, a field of the provisional SLS format of the
// testbed: #RRGGBB or #RRGGBBAA.
const DEFAULT_BACKGROUND_COLOR = '#282828';
const DEFAULT_FOREGROUND_COLOR = '#c8c8c8';
const DEFAULT_GENRE_COLOR = 'transparent';
const INFO_MODE = 'info';
const HTTP_PROTOCOLS = ['http:', 'https:'];
const MPD_EXTENSION = '.mpd';
const HLS_EXTENSION = '.m3u8';
// SLT Service@configuration (ATSC A/331, 6.3) of a broadband service.
const BROADBAND = 'Broadband';

async function profile() {
    const user = await profiles.profileOf(core.getCurrentUser());
    return `<span>${escapeHtml(user.name || '')}</span>${await avatarHtml(user.avatar)}`;
}

// initialMediaURL is the parameter of BpAFR-11, already checked
// (initialMediaParameter), or undefined. A broadcaster application that
// already replaced the Bootstrap Application keeps the video in full
// screen.
function openBootstrapApp(mode, initialMediaURL) {
    if (mode !== INFO_MODE) {
        playInitialMedia(initialMediaURL);
    }
    if (core.getGraphicsApp() === null) {
        core.setVideoSize('12%', '35%', '60%', '60%');
    }
}

// The initialMediaURL parameter (BpAFR-11): undefined when absent; an
// absolute HTTP URL of an MPD or M3U8 file (ABNT NBR 25602, Table D.1);
// otherwise an Error.
function initialMediaParameter(value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string') {
        throw new Error('initialMediaURL given more than once');
    }
    let url;
    try {
        url = new URL(value);
    } catch (err) {
        throw new Error(`initialMediaURL '${value}' is not an absolute URL`);
    }
    if (!HTTP_PROTOCOLS.includes(url.protocol)) {
        throw new Error(`initialMediaURL '${value}' is not HTTP`);
    }
    if (!url.pathname.endsWith(MPD_EXTENSION) && !url.pathname.endsWith(HLS_EXTENSION)) {
        throw new Error(`initialMediaURL '${value}' is neither an MPD nor an M3U8 file`);
    }
    return value;
}

// BpAFR-11 and BpAFR-10: the initialMediaURL parameter; without it, the
// media that aop-cc signals for the service. An HLS playlist plays only in
// the Broadband configuration: HLS is only broadband delivery (ABNT NBR
// 25602, Annex C); refused, no media plays.
function playInitialMedia(initialMediaURL) {
    const entry = core.getCurrentService();
    if (!entry) {
        return;
    }
    if (initialMediaURL === undefined) {
        core.playSignaledMedia();
        return;
    }
    if (isHlsPlaylist(initialMediaURL) && entry.configuration !== BROADBAND) {
        logger.error(`[media] HLS refused for ${entry.serviceContextId}, configuration ${entry.configuration}: `
            + `${initialMediaURL}`);
        core.stopMedia();
        return;
    }
    core.playInitialMedia(initialMediaURL);
}

function bootstrapAppData() {
    const bam = core.getCurrentService().bam;

    // appIconHtml (<img> with a data: URL) goes to <%- %>; the other fields
    // to <%= %>, which escapes.
    return {
        appName: bam.appName,
        appIconHtml: svgImageHtml(bam.appIcon, { alt: '' }, `appIcon do BAM de ${bam.globalServiceId}`),
        appDescription: bam.appDescription || '',
        backgroundColor: cssHexColor(bam.backgroundColor, DEFAULT_BACKGROUND_COLOR),
        foregroundColor: cssHexColor(bam.foregroundColor, DEFAULT_FOREGROUND_COLOR),
    };
}

function esgData() {
    try {
        const esg = core.getServiceSLS().esg;
        return {
            validFrom: esg.Service.validFrom,
            validTo: esg.Service.validTo,
            contentName: esg.Service.Name.text,
            contentDescription: esg.Service.Description.text,
            genreColor: cssHexColor(esg.Service.Genre.color, DEFAULT_GENRE_COLOR, { alpha: true }),
            genreTerm: esg.Service.Genre.term,
            contentAdvisoryRatings: `media/rating/${esg.Service.ContentAdvisoryRatings}.png`,
        };
    } catch (error) {
        return {
            validFrom: '',
            validTo: '',
            contentName: '',
            contentDescription: '',
            genreColor: DEFAULT_GENRE_COLOR,
            genreTerm: '',
            contentAdvisoryRatings: '',
        };
    }
}

// A Redis failure rejects (unsetCurrentService).
async function closeBootstrapApp(gui) {
    core.setDisplayGui(gui);
    core.setVideoURL();
    core.setVideoSize();
    await core.unsetCurrentService();
}

// BpAFR-09: the information of the Bootstrap Application is hidden and the
// video returns to full screen. The broadcaster application is launched by
// aop-application-lifecycle-manager, by the BALD.
function fullscreen() {
    core.setDisplayGui('');
    core.setVideoSize();
}

function isHlsPlaylist(url) {
    try {
        return new URL(url).pathname.endsWith(HLS_EXTENSION);
    } catch (err) {
        return false;
    }
}

module.exports = {
    profile,
    openBootstrapApp,
    initialMediaParameter,
    bootstrapAppData,
    esgData,
    closeBootstrapApp,
    fullscreen,
};

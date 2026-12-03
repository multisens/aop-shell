const core = require('../../core');
const logger = require('../../logger');
const { svgImageSource, cssHexColor } = require('../../display-values');
// The area of the video while the information of the service is on screen;
// the screen leaves it transparent.
const { video: VIDEO } = require('../../bootstrap-layout.json');

// Colors of the screen: only the format passes (cssHexColor); outside it,
// the palette of the other screens. BAM, Table 6: "Hexadecimal RGB color
// code with notation using a leading number sign (#)", so #RRGGBB.
const DEFAULT_BACKGROUND_COLOR = '#282828';
const DEFAULT_FOREGROUND_COLOR = '#c8c8c8';
const HTTP_PROTOCOLS = ['http:', 'https:'];
const MPD_EXTENSION = '.mpd';
const HLS_EXTENSION = '.m3u8';
// SLT Service@configuration (ATSC A/331, 6.3) of a broadband service.
const BROADBAND = 'Broadband';

// BpAFR-07 and BpAFR-11: the Bootstrap Application of the current service
// launched, when the service is chosen and before its screen loads: the
// media plays, the initialMediaURL already checked (initialMediaParameter)
// or the signaled one, and the video takes its area.
function launch(initialMediaURL) {
    playInitialMedia(initialMediaURL);
    showInformation();
}

// The information of the service on screen: the video in its area; a
// broadcaster application that already replaced the Bootstrap Application
// keeps the video in full screen.
function showInformation() {
    if (core.getGraphicsApp() === null) {
        core.setVideoSize(VIDEO.top, VIDEO.left, VIDEO.width, VIDEO.height);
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

// The data of the BAM of the current service the screen shows (BpAFR-06),
// the icon as a data: URL.
function bootstrapAppData() {
    const bam = core.getCurrentService().bam;

    return {
        appName: bam.appName,
        appIcon: svgImageSource(bam.appIcon, `appIcon do BAM de ${bam.globalServiceId}`),
        appDescription: bam.appDescription || '',
        backgroundColor: cssHexColor(bam.backgroundColor, DEFAULT_BACKGROUND_COLOR),
        foregroundColor: cssHexColor(bam.foregroundColor, DEFAULT_FOREGROUND_COLOR),
    };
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
    launch,
    showInformation,
    initialMediaParameter,
    bootstrapAppData,
    closeBootstrapApp,
    fullscreen,
};

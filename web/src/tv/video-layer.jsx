// The video layer: the Persistent Media Player at the URL of
// aop/display/layers/video/url, DASH by dash.js and HLS by video.js, in
// the position and size of aop/display/layers/video/size. The players take
// over the video element, so it is created here, outside React.
import { useEffect, useRef } from 'react';
import { EVENTS } from './event-bus.js';
import { useBus, useBusEvent } from './bus-context.js';
import { fetchPlaylist, hlsRefusal } from './hls-check.js';
import { watchDashEvents } from './dash-stream-events.js';
import { watchPlayback } from './player-events.js';
import { loadScript, loadStyle } from '../common/load-script.js';

const DASH_TYPE = 'application/dash+xml';
const HLS_TYPE = 'application/x-mpegURL';
const DASH_SCRIPT = '/js/dash.all.min.js';
const HLS_SCRIPT = '/js/video.min.js';
const HLS_STYLE = '/css/video-js.css';
const PLAYER_RESTART_MS = 500;
const HLS_REFUSED_NOTICE_MS = 8000;
const VIDEO_ID = 'video';
const GRAPHICS = 'graphics';
// Events of the document of the application, by the event classes of Tables
// C.28 and C.36.
const PLAYER_EVENT = 'media-player';
const STREAM_EVENT = 'dash-stream';
// Topic of the NCL editing commands of the stream (A.3.22.2).
const EDITING_TOPIC = 'video/event';
// MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED.
const SOURCE_NOT_SUPPORTED = 4;

export default function VideoLayer() {
    const bus = useBus();
    const container = useRef(null);
    const media = useRef(null);

    useEffect(() => {
        media.current = createMedia(container.current, bus);
        return () => media.current.stop();
    }, [bus]);

    useBusEvent(EVENTS.videoUrl, (url) => {
        media.current.play(url).catch((err) => {
            console.error('Error while processing DASH MPD/HLS M3U8:', err);
        });
    });
    useBusEvent(EVENTS.videoSize, (size) => {
        Object.assign(container.current.style, size);
    });

    return <div ref={container} className="absolute inset-0 w-full h-full z-[1]"></div>;
}

// The players of the container: play(url) and stop(). The events of the
// playback and of the stream go to the graphics layer; the NCL editing
// commands, to the broker; a refused HLS stream, to the notice element.
function createMedia(container, bus) {
    // video.js, for HLS, and dash.js, for DASH; at most one of them exists.
    let player = null;
    let dashPlayer = null;
    // The last media source asked for: a check of an older one that ends
    // later does not start it.
    let requestedUrl = '';

    // The playlists of the current source, whose change is a new
    // representation.
    let playlists = null;
    // The playback of the current video element.
    let playback = newVideo();

    function toApplication(name, detail) {
        bus.publish(EVENTS.layerEvent, { layer: GRAPHICS, name, init: { detail } });
    }

    function newVideo() {
        const video = newVideoElement(container);
        // An element already replaced still ends its last events.
        return watchPlayback(video, (event) => {
            if (video.isConnected) {
                toApplication(PLAYER_EVENT, event);
            }
        });
    }

    // An HLS playlist is checked before it goes to the player.
    async function play(url) {
        if (url !== requestedUrl) {
            playback.stopped();
        }
        requestedUrl = url;
        if (url === '') {
            stop();
            return;
        }
        const mediaType = mediaTypeOf(url);
        if (mediaType === '') {
            videoElement(container).src = url;
            return;
        }
        if (mediaType === HLS_TYPE) {
            const refusal = await hlsRefusal(url, fetchPlaylist);
            if (url !== requestedUrl) {
                return;
            }
            if (refusal !== '') {
                stop();
                refuseHls(refusal);
                return;
            }
            await startHls(url);
            return;
        }
        await startDash(url);
    }

    // dash.js on the video element, with autoplay; a player already created
    // changes its source (PMPFR-08).
    async function startDash(url) {
        await loadScript(DASH_SCRIPT);
        if (url !== requestedUrl) {
            return;
        }
        if (player) {
            stop();
        }
        if (dashPlayer) {
            dashPlayer.attachSource(url);
            return;
        }
        const events = window.dashjs.MediaPlayer.events;
        dashPlayer = window.dashjs.MediaPlayer().create();
        const video = videoElement(container);
        watchDashEvents(dashPlayer, events.MANIFEST_LOADED, () => video.currentTime, {
            onEvent: (event) => toApplication(STREAM_EVENT, event),
            onEditing: (event) => {
                bus.publish(EVENTS.publish, { topic: EDITING_TOPIC, message: JSON.stringify(event) });
            },
        });
        dashPlayer.on(events.QUALITY_CHANGE_RENDERED, (event) => {
            if (event.mediaType === 'video' && Number.isFinite(event.oldQuality)) {
                playback.adapted(dashPlayer.getBitrateInfoListFor('video')[event.newQuality]);
            }
        });
        dashPlayer.on(events.ERROR, (event) => {
            playback.failed(event.error.code, event.error.message);
            console.warn('DASH player error — restarting...', event.error);
            setTimeout(() => {
                if (dashPlayer) {
                    dashPlayer.attachSource(requestedUrl);
                }
            }, PLAYER_RESTART_MS);
        });
        dashPlayer.initialize(video, url, true);
    }

    // video.js on the video element; a player already created changes its
    // source (PMPFR-08).
    async function startHls(url) {
        await Promise.all([loadScript(HLS_SCRIPT), loadStyle(HLS_STYLE)]);
        if (url !== requestedUrl) {
            return;
        }
        if (dashPlayer) {
            stop();
        }
        if (player) {
            player.src({ src: url, type: HLS_TYPE });
            startPlayer();
            return;
        }
        player = window.videojs(VIDEO_ID, {
            controls: true,
            autoplay: true,
            muted: true,
            playsinline: true,
            techOrder: ['html5'],
        });
        player.src({ src: url, type: HLS_TYPE });
        startPlayer();
        player.on('loadedmetadata', watchPlaylists);
        player.on('error', () => {
            const error = player.error();
            if (error !== null) {
                playback.failed(error.code, error.message);
            }
            console.warn('Player error — restarting...');
            const source = player.currentSource();
            setTimeout(() => {
                player.src(source);
                startPlayer();
            }, PLAYER_RESTART_MS);
        });
    }

    function watchPlaylists() {
        const current = player.tech(true).vhs?.playlists;
        if (!current || current === playlists) {
            return;
        }
        playlists = current;
        current.on('mediachange', () => {
            const { BANDWIDTH: bitrate, RESOLUTION: resolution } = current.media().attributes;
            playback.adapted({ width: resolution?.width, height: resolution?.height, bitrate });
        });
    }

    function startPlayer() {
        const playing = player.play();
        if (playing) {
            playing.catch((err) => {
                console.warn('Player did not start:', err);
            });
        }
    }

    // The players leave, and a new video element takes their place.
    function stop() {
        playback.stopped();
        if (player && !player.isDisposed()) {
            player.dispose(true);
        }
        player = null;
        if (dashPlayer) {
            dashPlayer.destroy();
            dashPlayer = null;
        }
        playback = newVideo();
    }

    // The refusal goes to the console, to the application and to the notice
    // element.
    function refuseHls(reason) {
        playback.failed(SOURCE_NOT_SUPPORTED, reason);
        console.error(`Fluxo HLS recusado: ${reason}`);
        bus.publish(EVENTS.notice, { value: `Fluxo HLS recusado: ${reason}`, timeout: HLS_REFUSED_NOTICE_MS });
    }

    return { play, stop };
}

function mediaTypeOf(url) {
    if (url.endsWith('mpd')) {
        return DASH_TYPE;
    }
    if (url.endsWith('m3u8')) {
        return HLS_TYPE;
    }
    return '';
}

// The container gets a new video element, muted, with autoplay, in place of
// whatever it had.
function newVideoElement(container) {
    const video = document.createElement('video');
    video.id = VIDEO_ID;
    video.className = 'video-js w-full h-full';
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    container.replaceChildren(video);
    return video;
}

function videoElement(container) {
    return container.querySelector('video');
}

// The events of the Persistent Media Player for the applications (7.6.2,
// PMPFR-14): the playback ones, with the payloads of Table C.29, from the
// video element.

const MS_PER_SECOND = 1000;

// Watches the playback of a video element, and calls notify with each event.
// Gives failed(code, message), for an error of the player; stopped(), for
// the end of the playback of a source; and adapted(representation), for a
// new representation, { width, height, bitrate }.
export function watchPlayback(video, notify) {
    let hasStarted = false;
    let isPaused = false;

    video.addEventListener('playing', () => {
        if (!hasStarted) {
            notify({ eventType: 'started' });
        } else if (isPaused) {
            notify({ eventType: 'resumed' });
        }
        hasStarted = true;
        isPaused = false;
    });
    // The element also pauses at the end of the media and on the change of
    // source.
    video.addEventListener('pause', () => {
        if (hasStarted && !isPaused && !video.ended) {
            isPaused = true;
            notify({ eventType: 'paused' });
        }
    });
    video.addEventListener('waiting', () => {
        notify({ eventType: 'waiting' });
    });
    video.addEventListener('canplay', () => {
        notify({ eventType: 'canPlay' });
    });
    video.addEventListener('ratechange', () => {
        notify({ eventType: 'playbackRateChange', playbackRate: video.playbackRate });
    });
    video.addEventListener('timeupdate', () => {
        notify({ eventType: 'timeupdate', currTime: Math.round(video.currentTime * MS_PER_SECOND) });
    });

    // The next playback starts again.
    function reset() {
        hasStarted = false;
        isPaused = false;
    }

    return {
        failed(code, message) {
            reset();
            notify({ eventType: 'error', code, message });
        },
        stopped() {
            if (hasStarted) {
                notify({ eventType: 'stopped' });
            }
            reset();
        },
        adapted({ width, height, bitrate }) {
            notify({ eventType: 'adaptationChange', width, height, bitrate });
        },
    };
}

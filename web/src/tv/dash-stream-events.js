// The events of the DASH stream (ISO/IEC 23009-1, 5.10), those of the MPD
// and the inband ones, with the payload of Table C.36: the NCL editing
// commands go to the platform as soon as they are received (A.3.22.2), and
// the others to the application when they start.

export const EDITING_SCHEME = 'urn:sbtvd:event:editing:2025';

// Modes of dash.js: the dispatchMode onReceive and onStart of Table C.36.
const ON_RECEIVE = 'eventModeOnReceive';
const ON_START = 'eventModeOnStart';
// event_duration of an inband event with unknown duration.
const UNKNOWN_DURATION = 0xFFFFFFFF;

// Follows the events of the player, a dash.js one, whose time is that of the
// video element; an event received before the video has a position waits for
// it. onEvent gets those of the application, and onEditing the editing
// commands.
export function watchDashEvents(player, manifestLoaded, video, { onEvent, onEditing }) {
    const watched = new Set();
    player.on(manifestLoaded, ({ data }) => {
        for (const scheme of schemesOf(data)) {
            if (watched.has(scheme)) {
                continue;
            }
            watched.add(scheme);
            const isEditing = scheme === EDITING_SCHEME;
            const deliver = isEditing ? onEditing : onEvent;
            player.on(scheme, ({ event }) => {
                const send = () => deliver(dashStreamPayload(event, video.currentTime));
                if (video.currentTime > 0) {
                    send();
                } else {
                    video.addEventListener('playing', send, { once: true });
                }
            }, null, { mode: isEditing ? ON_RECEIVE : ON_START });
        }
    });
}

// The schemes of the Event Streams of the MPD, as dash.js parses it.
export function schemesOf(manifest) {
    const schemes = new Set();
    for (const period of manifest?.Period_asArray ?? []) {
        const inband = (period.AdaptationSet_asArray ?? []).flatMap((set) => [
            ...(set.InbandEventStream_asArray ?? []),
            ...(set.Representation_asArray ?? []).flatMap((item) => item.InbandEventStream_asArray ?? []),
        ]);
        for (const { schemeIdUri } of [...(period.EventStream_asArray ?? []), ...inband]) {
            schemes.add(schemeIdUri);
        }
    }
    return schemes;
}

// Table C.36; an optional field without a value is left out.
export function dashStreamPayload(event, currentTime) {
    const { schemeIdUri, value, timescale } = event.eventStream;
    const payload = { schemeIdUri, eventTime: event.calculatedPresentationTime, currentTime };
    if (value !== undefined && value !== '') {
        payload.value = String(value);
    }
    if (Number.isFinite(event.duration) && event.duration !== UNKNOWN_DURATION / timescale) {
        payload.duration = event.duration;
    }
    if (event.id !== null && event.id !== undefined) {
        payload.id = Number(event.id);
    }
    if (event.messageData !== undefined) {
        Object.assign(payload, dataOf(event.messageData));
    }
    return payload;
}

// The data of an MPD event is text; that of an inband one is bytes, in
// Base64 when they are not UTF-8.
function dataOf(messageData) {
    if (!ArrayBuffer.isView(messageData)) {
        return { data: String(messageData) };
    }
    try {
        return { data: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(messageData) };
    } catch (err) {
        const text = Array.from(messageData, (byte) => String.fromCharCode(byte)).join('');
        return { data: btoa(text), base64Encoded: true };
    }
}

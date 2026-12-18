// A layer of the TV in a frame (graphics or rxgui): the page at the URL of
// its topic, the events for that page and the Back the page did not cancel.
import { useEffect, useRef, useState } from 'react';
import { EVENTS } from './event-bus.js';
import { KEY_ESCAPE, TARGETS } from './key-routing.js';
import { useBus, useBusEvent } from './bus-context.js';

const EVENT_MESSAGE_TYPE = 'tv30-aop-event';
// The Back the application or the screen did not cancel, from the bridge in
// its document.
const BACK_MESSAGE_TYPE = 'tv30-aop-back';
const BACK_KEY = 'BrowserBack';
const KEYDOWN = 'keydown';
// An empty URL clears the frame: the page it had leaves.
const EMPTY_PAGE = 'about:blank';
const STACK = { graphics: 'z-[2]', rxgui: 'z-[3]' };

// The frame starts without the src attribute; an empty URL clears it, with
// the empty page. The page may play media with sound without a gesture of its
// own.
export default function LayerFrame({ layer }) {
    const bus = useBus();
    const frame = useRef(null);
    const [src, setSrc] = useState(null);

    useBusEvent(EVENTS.layerUrl, (change) => {
        if (change.layer === layer) {
            setSrc(change.url);
        }
    });
    useBusEvent(EVENTS.layerEvent, (event) => {
        if (event.layer === layer) {
            postLayerEvent(frame.current, event.name, event.init);
        }
    });
    useBusEvent(EVENTS.key, (key) => {
        if (key.target !== layer) {
            return;
        }
        if (layer === TARGETS.interface) {
            interfaceKey(frame.current, key.key, bus);
        } else {
            postLayerEvent(frame.current, KEYDOWN, { key: key.key });
        }
    });

    useEffect(() => {
        bus.publish(EVENTS.layerShown, { layer, shown: Boolean(src) });
    }, [bus, layer, src]);

    // A Back the page of the frame did not cancel does what Escape does
    // without it.
    useEffect(() => {
        function onMessage(event) {
            if (!event.data || event.data.type !== BACK_MESSAGE_TYPE) {
                return;
            }
            const element = frame.current;
            if (!element.getAttribute('src') || event.source !== element.contentWindow) {
                return;
            }
            if (event.origin === frameOrigin(element)) {
                bus.publish(EVENTS.platformKey, KEY_ESCAPE);
            }
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [bus]);

    return (
        <iframe
            ref={frame}
            id={layer}
            title={layer}
            src={frameSource(src)}
            allow="autoplay"
            className={`absolute inset-0 w-full h-full border-0 ${STACK[layer]}`}
        ></iframe>
    );
}

// The src attribute: none before the first URL, the empty page for an
// empty one.
function frameSource(src) {
    if (src === null) {
        return undefined;
    }
    if (src === '') {
        return EMPTY_PAGE;
    }
    return src;
}

// The key to the screen of the interface layer: on its document, when it is
// of the origin of the page; otherwise by postMessage, to the bridge the
// screen includes (/js/interface-bridge.js). A Back the screen does not
// cancel goes to the platform as Escape.
function interfaceKey(element, key, bus) {
    const screenDocument = frameDocument(element);
    if (screenDocument === null) {
        postLayerEvent(element, KEYDOWN, { key });
        return;
    }
    const keydown = new KeyboardEvent(KEYDOWN, { key, bubbles: true, cancelable: true });
    const notCanceled = screenDocument.dispatchEvent(keydown);
    if (key === BACK_KEY && notCanceled) {
        bus.publish(EVENTS.platformKey, KEY_ESCAPE);
    }
}

// The event to the document of the frame, by postMessage, only to its
// origin; a frame without a page, or with one of the origin of the TV
// page, gets nothing.
function postLayerEvent(element, name, init) {
    if (!element.getAttribute('src') || !element.contentWindow || frameDocument(element)) {
        return;
    }
    const message = { type: EVENT_MESSAGE_TYPE, event: name, ...init };
    element.contentWindow.postMessage(message, frameOrigin(element));
}

function frameOrigin(element) {
    return new URL(element.src, window.location.href).origin;
}

// The document of the frame, or null when its origin is another one.
function frameDocument(element) {
    try {
        return element.contentDocument;
    } catch (err) {
        return null;
    }
}

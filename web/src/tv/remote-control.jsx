// The remote control: the single entry point of the keys of the platform.
// Each key goes to the notice element, to a layer or to the platform, by
// the state the components publish.
import { useEffect, useRef } from 'react';
import { EVENTS } from './event-bus.js';
import { routeKey, TARGETS } from './key-routing.js';
import { useBus, useBusEvent } from './bus-context.js';

const KEYDOWN_ROUTE = '/keydown/';

export default function RemoteControl() {
    const bus = useBus();
    const state = useRef({ noticeCaptures: false, graphicsShown: false, interfaceShown: false });

    useBusEvent(EVENTS.noticeCapture, (captures) => {
        state.current.noticeCaptures = captures;
    });
    useBusEvent(EVENTS.layerShown, ({ layer, shown }) => {
        if (layer === TARGETS.graphics) {
            state.current.graphicsShown = shown;
        } else {
            state.current.interfaceShown = shown;
        }
    });
    // A failure goes to the console.
    useBusEvent(EVENTS.platformKey, (keyCode) => {
        fetch(`${KEYDOWN_ROUTE}${keyCode}`).catch((err) => {
            console.error(`Tecla ${keyCode} nao enviada a plataforma:`, err);
        });
    });

    useEffect(() => {
        function onKeyDown(event) {
            const route = routeKey(event, state.current);
            if (route === null || route.target !== TARGETS.notice) {
                event.preventDefault();
            }
            if (route === null) {
                return;
            }
            if (route.target === TARGETS.platform) {
                bus.publish(EVENTS.platformKey, route.key);
                return;
            }
            bus.publish(EVENTS.key, route);
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [bus]);

    return null;
}

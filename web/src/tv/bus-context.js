// The event bus of the TV page for its components.
import { createContext, useContext, useEffect, useRef } from 'react';

export const BusContext = createContext(null);

// The bus of the page.
export function useBus() {
    return useContext(BusContext);
}

// Calls handler with each payload of the event while the component is
// mounted; the latest handler is the one called.
export function useBusEvent(name, handler) {
    const bus = useBus();
    const latest = useRef(handler);
    latest.current = handler;
    useEffect(() => bus.subscribe(name, (payload) => latest.current(payload)), [bus, name]);
}

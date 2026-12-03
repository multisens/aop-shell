// The keys the TV page dispatches on the document of the screen.
import { useEffect, useRef } from 'react';

// Calls handler(event) on each keydown of the document while the component
// is mounted; the latest handler is the one called.
export function useKeys(handler) {
    const latest = useRef(handler);
    latest.current = handler;
    useEffect(() => {
        function onKeyDown(event) {
            latest.current(event);
        }
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);
}

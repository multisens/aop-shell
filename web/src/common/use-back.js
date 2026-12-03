// The Back of a screen (BrowserBack, 10.6.3): handler gives true when the
// screen used it, which cancels the event; otherwise it goes on to the
// platform.
import { useKeys } from './use-keys.js';

const BACK_KEY = 'BrowserBack';

export function useBack(handler) {
    useKeys((event) => {
        if (event.key === BACK_KEY && handler()) {
            event.preventDefault();
        }
    });
}

// What each item of the menu bar opens.
import { act } from './api.js';

const OPEN = {
    'menu-catalog': () => act('application-catalog', 'open'),
    'menu-epg': () => act('service-guide', 'open', { guide: 'epg' }),
    'menu-ecg': () => act('service-guide', 'open', { guide: 'ecg' }),
    'menu-access-panel': () => act('access-panel', 'open'),
};

// Opens the screen of the menu item; false when id is not a menu item.
export function openMenuItem(id) {
    const open = OPEN[id];
    if (open === undefined) {
        return false;
    }
    open();
    return true;
}

// Where a key of the remote control goes: the notice element, while it
// takes the keys; the broadcaster application in the graphics layer; the
// screen of the interface layer; or the platform.

// The targets of a key.
export const TARGETS = {
    notice: 'notice',
    graphics: 'graphics',
    interface: 'rxgui',
    platform: 'platform',
};

// Escape goes as Back and ContextMenu as Menu (ABNT NBR 25608, 10.6.3 and
// Table B.1) to the broadcaster application running or, without one, to
// the screen of the interface layer.
const APPLICATION_KEYS = { Escape: 'BrowserBack', ContextMenu: 'ContextMenu' };

// 27: Escape; 33, 34: PageUp, PageDown; 36: Home; 93: ContextMenu.
export const KEY_ESCAPE = 27;
const PLATFORM_KEYS = [KEY_ESCAPE, 33, 34, 36, 93];

// The route of the key { key, keyCode } in the state { noticeCaptures,
// graphicsShown, interfaceShown }: { target, key }, the key being the
// keyCode for the platform; null when nothing takes it.
export function routeKey(event, state) {
    if (state.noticeCaptures) {
        return { target: TARGETS.notice, key: event.key };
    }
    const applicationKey = APPLICATION_KEYS[event.key];
    if (state.graphicsShown && applicationKey !== undefined) {
        return { target: TARGETS.graphics, key: applicationKey };
    }
    if (state.interfaceShown && applicationKey !== undefined) {
        return { target: TARGETS.interface, key: applicationKey };
    }
    if (PLATFORM_KEYS.includes(event.keyCode)) {
        return { target: TARGETS.platform, key: event.keyCode };
    }
    if (state.interfaceShown) {
        return { target: TARGETS.interface, key: event.key };
    }
    if (state.graphicsShown) {
        return { target: TARGETS.graphics, key: event.key };
    }
    return null;
}

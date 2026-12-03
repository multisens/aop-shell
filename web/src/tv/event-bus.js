// The event bus of the TV page: the components publish and subscribe by
// event name, without knowing each other.

// The events of the bus and what each one carries.
export const EVENTS = {
    // A layer of aop/display/layers: { layer, url } for graphics and rxgui.
    layerUrl: 'layer-url',
    // aop/display/layers/video/url: the URL, empty to stop.
    videoUrl: 'video-url',
    // aop/display/layers/video/size: { top, left, width, height }.
    videoSize: 'video-size',
    // aop/display/layers/popup/<type>[/message]: { type, raw }.
    popup: 'popup',
    // A notice of the platform itself: { value, timeout }.
    notice: 'notice',
    // Whether the notice element takes the keys: a boolean.
    noticeCapture: 'notice-capture',
    // Whether a layer frame shows a page: { layer, shown }.
    layerShown: 'layer-shown',
    // A key for a target: { target, key }.
    key: 'key',
    // A key for the platform: the keyCode.
    platformKey: 'platform-key',
    // An event for the document of a layer: { layer, name, init }.
    layerEvent: 'layer-event',
    // A message to publish on the broker: { topic, message }.
    publish: 'publish',
};

// A bus with publish(name, payload) and subscribe(name, handler), which
// gives the function that cancels the subscription. A handler that throws
// goes to the console and does not stop the others.
export function createEventBus() {
    const handlers = new Map();

    function subscribe(name, handler) {
        if (!handlers.has(name)) {
            handlers.set(name, new Set());
        }
        handlers.get(name).add(handler);
        return () => {
            handlers.get(name).delete(handler);
        };
    }

    function publish(name, payload) {
        const subscribed = handlers.get(name);
        if (!subscribed) {
            return;
        }
        for (const handler of [...subscribed]) {
            try {
                handler(payload);
            } catch (err) {
                console.error(`Evento ${name} nao tratado:`, err);
            }
        }
    }

    return { publish, subscribe };
}

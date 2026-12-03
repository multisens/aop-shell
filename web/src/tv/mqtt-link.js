// The MQTT of the TV page, on its own origin, on /mqtt (the shell passes it
// on to the broker): each message of aop/display/layers goes to the bus,
// and what the bus asks to publish goes to the broker.
import { EVENTS } from './event-bus.js';

const DISPLAY_TOPIC = 'aop/display/layers/';
const VIDEO_EVENT_TOPIC = 'video/event';
const LAYER_FRAMES = ['graphics', 'rxgui'];
const MQTT_CONNECT_TIMEOUT_MS = 4000;
// One MQTT client identifier per page: two pages of the TV open at once do
// not take the connection of each other.
const MQTT_CLIENT_ID_PREFIX = 'aop-shell-';
const MQTT_CLIENT_ID_SUFFIX_BYTES = 4;
const READY_ROUTE = '/ready';

// Connects with connectMqtt(url, options), the connect of the MQTT client
// library; location is that of the page. Gives end(), which closes the
// connection and leaves the bus.
export function linkMqtt(bus, connectMqtt, location) {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const client = connectMqtt(`${scheme}://${location.host}/mqtt`, {
        clean: true,
        connectTimeout: MQTT_CONNECT_TIMEOUT_MS,
        clientId: MQTT_CLIENT_ID_PREFIX + randomHex(MQTT_CLIENT_ID_SUFFIX_BYTES),
    });
    client.on('connect', () => {
        subscribeTopics(client);
        fetch(READY_ROUTE).catch((err) => {
            console.error('Prontidao nao enviada a plataforma:', err);
        });
    });
    // An exception in the handling goes to the console: escaping to the MQTT
    // client, it would stop the page from handling the next messages.
    client.on('message', (topic, message) => {
        try {
            toBus(bus, topic, message.toString());
        } catch (err) {
            console.error(`Mensagem MQTT em ${topic} nao tratada:`, err);
        }
    });
    const leave = bus.subscribe(EVENTS.publish, ({ topic, message }) => {
        client.publish(topic, message);
    });
    return {
        end() {
            leave();
            client.end();
        },
    };
}

function subscribeTopics(client) {
    client.subscribe(`${DISPLAY_TOPIC}+`, { noLocal: true });
    client.subscribe(`${DISPLAY_TOPIC}video/+`, { noLocal: true });
    client.subscribe(`${DISPLAY_TOPIC}popup/+/message`, { noLocal: true });
    // QR code and PIN of the pairing (C.4.3.2, C.4.3.3) and notice
    // (C.6.14.5): published on popup/<type>, without /message.
    client.subscribe(`${DISPLAY_TOPIC}popup/+`, { noLocal: true });
    client.subscribe(VIDEO_EVENT_TOPIC, { noLocal: true });
}

// The message of a subscribed topic as an event of the bus.
export function toBus(bus, topic, message) {
    if (topic === VIDEO_EVENT_TOPIC) {
        bus.publish(EVENTS.layerEvent, { layer: 'graphics', name: 'stream_event', init: { detail: message } });
        return;
    }
    const layer = topic.replace(DISPLAY_TOPIC, '');
    if (LAYER_FRAMES.includes(layer)) {
        bus.publish(EVENTS.layerUrl, { layer, url: message });
    } else if (layer === 'video/url') {
        bus.publish(EVENTS.videoUrl, message);
    } else if (layer === 'video/size') {
        bus.publish(EVENTS.videoSize, JSON.parse(message));
    } else if (layer.startsWith('popup/')) {
        bus.publish(EVENTS.popup, { type: layer.split('/')[1], raw: message });
    }
}

// Hexadecimal text of bytes random bytes.
function randomHex(bytes) {
    const values = crypto.getRandomValues(new Uint8Array(bytes));
    return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}

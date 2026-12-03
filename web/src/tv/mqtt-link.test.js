// The MQTT of the TV page and the events of the bus.
import { describe, expect, test } from 'vitest';
import { createEventBus, EVENTS } from './event-bus.js';
import { linkMqtt, toBus } from './mqtt-link.js';

function recorder() {
    const bus = createEventBus();
    const events = [];
    for (const name of Object.values(EVENTS)) {
        bus.subscribe(name, (payload) => events.push([name, payload]));
    }
    return { bus, events };
}

describe('mensagens do broker no barramento', () => {
    test('camadas, video, pop-ups e evento de fluxo', () => {
        const { bus, events } = recorder();
        toBus(bus, 'aop/display/layers/graphics', 'http://app.test/');
        toBus(bus, 'aop/display/layers/rxgui', '/application-catalog');
        toBus(bus, 'aop/display/layers/video/url', 'http://x.test/a.mpd');
        toBus(bus, 'aop/display/layers/video/size', '{"top":"0"}');
        toBus(bus, 'aop/display/layers/popup/pin', '{"value":"0042"}');
        toBus(bus, 'aop/display/layers/popup/yesno/message', '{"value":"?"}');
        toBus(bus, 'video/event', 'ev');
        expect(events).toEqual([
            [EVENTS.layerUrl, { layer: 'graphics', url: 'http://app.test/' }],
            [EVENTS.layerUrl, { layer: 'rxgui', url: '/application-catalog' }],
            [EVENTS.videoUrl, 'http://x.test/a.mpd'],
            [EVENTS.videoSize, { top: '0' }],
            [EVENTS.popup, { type: 'pin', raw: '{"value":"0042"}' }],
            [EVENTS.popup, { type: 'yesno', raw: '{"value":"?"}' }],
            [EVENTS.layerEvent, { layer: 'graphics', name: 'stream_event', init: { detail: 'ev' } }],
        ]);
    });

    test('cada pagina conecta com o proprio identificador, aop-shell-<sufixo>, e sessao limpa', () => {
        const connections = [];
        const connect = (url, options) => {
            connections.push({ url, options });
            return { on() {}, publish() {}, end() {} };
        };
        const location = { protocol: 'http:', host: 'localhost:8080' };
        linkMqtt(createEventBus(), connect, location);
        linkMqtt(createEventBus(), connect, location);
        expect(connections[0].url).toBe('ws://localhost:8080/mqtt');
        expect(connections[0].options.clean).toBe(true);
        expect(connections[0].options.clientId).toMatch(/^aop-shell-[0-9a-f]{8}$/);
        expect(connections[0].options.clientId).not.toBe(connections[1].options.clientId);
    });

    test('o que o barramento pede para publicar vai ao broker; end sai do barramento', () => {
        const published = [];
        const bus = createEventBus();
        const link = linkMqtt(bus, () => ({ on() {}, publish: (t, m) => published.push([t, m]), end() {} }),
            { protocol: 'https:', host: 'tv.test' });
        bus.publish(EVENTS.publish, { topic: 'a/b', message: 'true' });
        link.end();
        bus.publish(EVENTS.publish, { topic: 'a/b', message: 'false' });
        expect(published).toEqual([['a/b', 'true']]);
    });
});

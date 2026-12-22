// The events of the DASH stream, in the payload of Table C.36.
import { expect, test } from 'vitest';
import { EDITING_SCHEME, dashStreamPayload, watchDashEvents } from './dash-stream-events.js';

const SCHEME = 'urn:example:message';
const MANIFEST = {
    Period_asArray: [{
        EventStream_asArray: [{ schemeIdUri: SCHEME }],
        AdaptationSet_asArray: [{ InbandEventStream_asArray: [{ schemeIdUri: EDITING_SCHEME }, { schemeIdUri: SCHEME }] },
            {}],
    }],
};

function dashEvent(schemeIdUri, fields = {}) {
    return { eventStream: { schemeIdUri, value: '', timescale: 1000 }, calculatedPresentationTime: 12.5, duration: 2,
        id: '7', messageData: 'texto', ...fields };
}

test('os eventos de edicao vao a plataforma ao chegar; os outros, a aplicacao no inicio', () => {
    const handlers = [];
    const player = { on: (type, listener, scope, options) => handlers.push({ type, listener, mode: options?.mode }) };
    const toApplication = [];
    const toPlatform = [];
    watchDashEvents(player, 'manifestLoaded', { currentTime: 10 }, {
        onEvent: (event) => toApplication.push(event),
        onEditing: (event) => toPlatform.push(event),
    });
    handlers[0].listener({ data: MANIFEST });
    handlers[0].listener({ data: MANIFEST });
    expect(handlers.slice(1).map(({ type, mode }) => [type, mode])).toEqual([
        [SCHEME, 'eventModeOnStart'], [EDITING_SCHEME, 'eventModeOnReceive']]);
    handlers[1].listener({ event: dashEvent(SCHEME) });
    handlers[2].listener({ event: dashEvent(EDITING_SCHEME) });
    const payload = { eventTime: 12.5, currentTime: 10, duration: 2, id: 7, data: 'texto' };
    expect(toApplication).toEqual([{ schemeIdUri: SCHEME, ...payload }]);
    expect(toPlatform).toEqual([{ schemeIdUri: EDITING_SCHEME, ...payload }]);
});

test('evento recebido antes de o video ter posicao espera a reproducao', () => {
    const handlers = [];
    const player = { on: (type, listener) => handlers.push(listener) };
    const video = Object.assign(new EventTarget(), { currentTime: 0 });
    const toPlatform = [];
    watchDashEvents(player, 'manifestLoaded', video, {
        onEvent: () => {},
        onEditing: (event) => toPlatform.push(event.currentTime),
    });
    handlers[0]({ data: MANIFEST });
    handlers[2]({ event: dashEvent(EDITING_SCHEME) });
    expect(toPlatform).toEqual([]);
    video.currentTime = 11;
    video.dispatchEvent(new Event('playing'));
    video.dispatchEvent(new Event('playing'));
    expect(toPlatform).toEqual([11]);
});

test('campo opcional sem valor fica de fora', () => {
    const event = dashEvent(SCHEME, { duration: 0xFFFFFFFF / 1000, id: null, messageData: undefined });
    expect(dashStreamPayload(event, 1)).toEqual({ schemeIdUri: SCHEME, eventTime: 12.5, currentTime: 1 });
    expect(dashStreamPayload({ ...event, duration: NaN }, 1).duration).toBeUndefined();
});

test('corpo inband: UTF-8 como texto; fora disso, em Base64', () => {
    const text = dashStreamPayload(dashEvent(SCHEME, { messageData: new TextEncoder().encode('ação') }), 1);
    expect(text.data).toBe('ação');
    expect(text.base64Encoded).toBeUndefined();
    const bytes = dashStreamPayload(dashEvent(SCHEME, { messageData: new Uint8Array([0xff, 0x00]) }), 1);
    expect(bytes).toMatchObject({ data: '/wA=', base64Encoded: true });
});

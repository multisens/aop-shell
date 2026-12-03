// The components of the TV page, on the bus: the pop-up text enters as
// text, the yes/no answers by the keys, and the remote control routes the
// keys by the state the layers publish.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { BusContext } from './bus-context.js';
import { createEventBus, EVENTS } from './event-bus.js';
import NoticeElement from './notice-element.jsx';
import RemoteControl from './remote-control.jsx';
import LayerFrame from './layer-frame.jsx';

const INJECTION = '<img src=x onerror="window.__injetado=1">';

function mount(children) {
    const bus = createEventBus();
    const events = [];
    for (const name of Object.values(EVENTS)) {
        bus.subscribe(name, (payload) => events.push([name, payload]));
    }
    const view = render(<BusContext.Provider value={bus}>{children}</BusContext.Provider>);
    return { bus, events, view };
}

function press(key, keyCode) {
    act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, keyCode, bubbles: true, cancelable: true }));
    });
}

afterEach(() => cleanup());

describe('elemento de avisos', () => {
    test('o texto do sim/nao entra como texto; Direita e Enter respondem Nao', () => {
        const { bus, events, view } = mount(<><NoticeElement /><RemoteControl /></>);
        act(() => {
            bus.publish(EVENTS.popup, { type: 'yesno', raw: JSON.stringify({ value: INJECTION, timeout: 10000 }) });
        });
        const popup = view.container.querySelector('#popup');
        expect(popup.textContent).toContain(INJECTION);
        expect(popup.querySelector('img')).toBeNull();
        expect(events).toContainEqual([EVENTS.noticeCapture, true]);
        press('ArrowRight', 39);
        press('Enter', 13);
        expect(events).toContainEqual([EVENTS.publish, { topic: 'aop/display/layers/popup/yesno/response',
            message: 'false' }]);
        expect(view.container.querySelector('#popup')).toBeNull();
        expect(events.filter(([name]) => name === EVENTS.noticeCapture).at(-1)).toEqual([EVENTS.noticeCapture, false]);
    });
});

describe('controle remoto e camada de interface', () => {
    test('URL vazia limpa a camada: a pagina anterior sai e a camada deixa de contar como mostrada', () => {
        const { bus, events, view } = mount(<LayerFrame layer="rxgui" />);
        act(() => {
            bus.publish(EVENTS.layerUrl, { layer: 'rxgui', url: '/bootstrap-application' });
        });
        act(() => {
            bus.publish(EVENTS.layerUrl, { layer: 'rxgui', url: '' });
        });
        expect(view.container.querySelector('#rxgui').getAttribute('src')).toBe('about:blank');
        expect(events.filter(([name]) => name === EVENTS.layerShown).at(-1))
            .toEqual([EVENTS.layerShown, { layer: 'rxgui', shown: false }]);
    });

    test('sem tela: Escape vai a plataforma', () => {
        const { events } = mount(<RemoteControl />);
        press('Escape', 27);
        expect(events).toContainEqual([EVENTS.platformKey, 27]);
    });

    test('tela da plataforma: Escape vai a ela como BrowserBack; nao cancelado, a plataforma faz o Escape', () => {
        const { bus, events, view } = mount(<><LayerFrame layer="rxgui" /><RemoteControl /></>);
        act(() => {
            bus.publish(EVENTS.layerUrl, { layer: 'rxgui', url: 'about:blank' });
        });
        const frame = view.container.querySelector('#rxgui');
        const received = [];
        frame.contentDocument.addEventListener('keydown', (event) => received.push(event.key));
        press('Escape', 27);
        expect(received).toEqual(['BrowserBack']);
        expect(events.filter(([name]) => name === EVENTS.platformKey)).toEqual([[EVENTS.platformKey, 27]]);
    });

    test('tela que cancela o Back: nada vai a plataforma', () => {
        const { bus, events, view } = mount(<><LayerFrame layer="rxgui" /><RemoteControl /></>);
        act(() => {
            bus.publish(EVENTS.layerUrl, { layer: 'rxgui', url: 'about:blank' });
        });
        const frame = view.container.querySelector('#rxgui');
        frame.contentDocument.addEventListener('keydown', (event) => event.preventDefault());
        press('Escape', 27);
        expect(events.filter(([name]) => name === EVENTS.platformKey)).toEqual([]);
    });
});

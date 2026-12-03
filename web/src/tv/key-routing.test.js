// Where each key goes (ABNT NBR 25608, 10.6.3 and Table B.1).
import { describe, expect, test } from 'vitest';
import { routeKey, TARGETS } from './key-routing.js';

const KEYS = { Escape: 27, ContextMenu: 93, Home: 36, PageUp: 33, a: 65 };
const key = (name) => ({ key: name, keyCode: KEYS[name] });
const state = (change) => ({ noticeCaptures: false, graphicsShown: false, interfaceShown: false, ...change });

describe('roteamento das teclas', () => {
    test('com o sim/nao na tela, toda tecla vai ao elemento de avisos', () => {
        expect(routeKey(key('Escape'), state({ noticeCaptures: true, graphicsShown: true })))
            .toEqual({ target: TARGETS.notice, key: 'Escape' });
    });

    test('com aplicacao: Escape vai como BrowserBack e ContextMenu como ContextMenu; Home vai a plataforma', () => {
        const app = state({ graphicsShown: true });
        expect(routeKey(key('Escape'), app)).toEqual({ target: TARGETS.graphics, key: 'BrowserBack' });
        expect(routeKey(key('ContextMenu'), app)).toEqual({ target: TARGETS.graphics, key: 'ContextMenu' });
        expect(routeKey(key('Home'), app)).toEqual({ target: TARGETS.platform, key: 36 });
        expect(routeKey(key('a'), app)).toEqual({ target: TARGETS.graphics, key: 'a' });
    });

    test('com tela na camada de interface: as teclas vao a ela, menos as do grupo fixo', () => {
        const screen = state({ interfaceShown: true });
        expect(routeKey(key('Escape'), screen)).toEqual({ target: TARGETS.interface, key: 'BrowserBack' });
        expect(routeKey(key('a'), screen)).toEqual({ target: TARGETS.interface, key: 'a' });
        expect(routeKey(key('PageUp'), screen)).toEqual({ target: TARGETS.platform, key: 33 });
    });

    test('sem aplicacao nem tela: Escape e ContextMenu vao a plataforma; o resto a ninguem', () => {
        expect(routeKey(key('Escape'), state())).toEqual({ target: TARGETS.platform, key: 27 });
        expect(routeKey(key('ContextMenu'), state())).toEqual({ target: TARGETS.platform, key: 93 });
        expect(routeKey(key('a'), state())).toBeNull();
    });
});

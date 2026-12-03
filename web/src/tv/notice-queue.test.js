// The pop-ups of the notice element, with the deadlines on a clock of the
// test.
import { describe, expect, test } from 'vitest';
import { createNoticeQueue } from './notice-queue.js';

const PRAZO = 120000;
const CLOSE = '{"close":true}';
const open = (value, timeout = PRAZO) => JSON.stringify({ value, timeout });
const aviso = (value, timeout = 5000) => JSON.stringify({ value, timeout });

// The queue with a clock: deliver(type, raw), advance(ms), the pop-up on
// screen, the answers and the warnings.
function element() {
    let now = 0;
    let next = 1;
    const timers = new Map();
    const state = { popup: null, answers: [], warnings: [], timers };
    const queue = createNoticeQueue({
        onChange: (popup) => {
            state.popup = popup;
        },
        respond: (yes) => state.answers.push(yes),
        setTimer: (fn, ms) => {
            const id = next++;
            timers.set(id, { at: now + (Number.isFinite(ms) ? ms : 0), fn });
            return id;
        },
        clearTimer: (id) => timers.delete(id),
        warn: (message) => state.warnings.push(message),
    });
    state.deliver = (type, raw) => queue.receive(type, raw);
    state.answer = (yes) => queue.answer(yes);
    state.notify = (value, timeout) => queue.notify(value, timeout);
    state.advance = (ms) => {
        const until = now + ms;
        for (;;) {
            const due = [...timers].filter(([, t]) => t.at <= until).sort(([, a], [, b]) => a.at - b.at)[0];
            if (!due) {
                break;
            }
            timers.delete(due[0]);
            now = due[1].at;
            due[1].fn();
        }
        now = until;
    };
    return state;
}

describe('QR code e PIN', () => {
    test('ficam na tela ate o {"close":true} do mesmo tipo', () => {
        const p = element();
        p.deliver('qrcode', open('chave'));
        p.advance(100000);
        expect(p.popup).toEqual({ type: 'qrcode', value: 'chave' });
        p.deliver('pin', CLOSE);
        expect(p.popup.type).toBe('qrcode');
        p.deliver('qrcode', CLOSE);
        expect(p.popup).toBeNull();
        expect(p.timers.size).toBe(0);
    });

    test('trava de seguranca: sem fechamento, saem no prazo da abertura', () => {
        const p = element();
        p.deliver('pin', open('1234'));
        p.advance(PRAZO - 1);
        expect(p.popup).not.toBeNull();
        p.advance(1);
        expect(p.popup).toBeNull();
    });

    test('o prazo de um pop-up que saiu ou foi substituido nao fecha o seguinte', () => {
        const p = element();
        p.deliver('pin', open('1111', 5000));
        p.deliver('qrcode', open('chave'));
        p.advance(6000);
        expect(p.popup.type).toBe('qrcode');
    });
});

describe('sim/nao', () => {
    test('a resposta fecha e responde; o prazo responde false', () => {
        const p = element();
        p.deliver('yesno', open('Autoriza?', 10000));
        p.answer(true);
        expect(p.answers).toEqual([true]);
        expect(p.popup).toBeNull();
        p.advance(20000);
        expect(p.answers).toEqual([true]);
        p.deliver('yesno', open('De novo?', 10000));
        p.advance(10000);
        expect(p.answers).toEqual([true, false]);
    });

    test('{"close":true} nao fecha o sim/nao', () => {
        const p = element();
        p.deliver('yesno', open('Autoriza?', 10000));
        p.deliver('yesno', CLOSE);
        expect(p.popup.type).toBe('yesno');
        expect(p.answers).toEqual([]);
    });

    test('substituido pelo QR code: sem resposta atrasada', () => {
        const p = element();
        p.deliver('yesno', open('Autoriza?', 10000));
        p.deliver('qrcode', open('chave'));
        p.advance(20000);
        expect(p.answers).toEqual([]);
        p.answer(true);
        expect(p.answers).toEqual([]);
    });
});

describe('mensagem invalida', () => {
    test('nao lanca, nao muda a tela e vai para o aviso do console', () => {
        const p = element();
        p.deliver('qrcode', open('chave'));
        for (const bad of ['nao-json', '', '{', 'null', '[]', '"texto"', '42', 'true', '{}', '{"value":5}',
            '{"close":"true"}', '{"close":1}', '{"close":false}', '{"value":null,"timeout":1000}']) {
            p.deliver('qrcode', bad);
            p.deliver('pin', bad);
        }
        p.deliver('xyz', open('x'));
        expect(p.popup).toEqual({ type: 'qrcode', value: 'chave' });
        expect(p.warnings.length).toBeGreaterThan(0);
    });
});

describe('aviso (info)', () => {
    test('fecha sozinho no prazo; prazo ausente, zero, negativo ou nao numero vira 5 s', () => {
        for (const msg of ['{"value":"a"}', '{"value":"a","timeout":0}', '{"value":"a","timeout":-1}',
            '{"value":"a","timeout":"x"}', '{"value":"a","timeout":null}']) {
            const p = element();
            p.deliver('info', msg);
            p.deliver('info', CLOSE);
            p.advance(4999);
            expect(p.popup, msg).not.toBeNull();
            p.advance(1);
            expect(p.popup, msg).toBeNull();
        }
    });

    test('com o sim/nao aberto, espera a resposta ou o prazo', () => {
        const p = element();
        p.deliver('yesno', open('Autoriza?', 10000));
        p.deliver('info', aviso('aviso'));
        expect(p.popup.type).toBe('yesno');
        p.advance(10000);
        expect(p.answers).toEqual([false]);
        expect(p.popup).toEqual({ type: 'info', value: 'aviso' });
    });

    test('fila de 3: o excedente e descartado e avisado', () => {
        const p = element();
        p.deliver('yesno', open('Autoriza?', 60000));
        for (let i = 1; i <= 5; i++) {
            p.deliver('info', aviso(`aviso ${i}`));
        }
        expect(p.warnings.filter((w) => /fila cheia/.test(w))).toHaveLength(2);
        p.answer(false);
        const shown = [];
        while (p.popup !== null) {
            shown.push(p.popup.value);
            p.advance(5000);
        }
        expect(shown).toEqual(['aviso 1', 'aviso 2', 'aviso 3']);
    });

    test('substituido na tela, volta para a fila e aparece com o prazo inteiro', () => {
        const p = element();
        p.deliver('info', aviso('aviso'));
        p.advance(2000);
        p.deliver('yesno', open('Autoriza?', 10000));
        p.advance(5000);
        expect(p.popup.type).toBe('yesno');
        p.answer(true);
        expect(p.popup).toEqual({ type: 'info', value: 'aviso' });
        p.advance(4999);
        expect(p.popup).not.toBeNull();
        p.advance(1);
        expect(p.popup).toBeNull();
    });

    test('o aviso da plataforma entra na mesma fila', () => {
        const p = element();
        p.deliver('pin', open('0042'));
        p.notify('Fluxo HLS recusado', 8000);
        expect(p.popup.type).toBe('pin');
        p.deliver('pin', CLOSE);
        expect(p.popup).toEqual({ type: 'info', value: 'Fluxo HLS recusado' });
    });
});

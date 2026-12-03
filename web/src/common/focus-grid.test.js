// The focus moved by the arrows over rows of items.
import { describe, expect, test } from 'vitest';
import { moveFocus } from './focus-grid.js';

const rows = [['a', 'b', 'c'], ['d', 'e'], ['f']];

describe('foco por setas', () => {
    test('anda na linha e para nas pontas', () => {
        expect(moveFocus(rows, 'a', 'ArrowRight')).toBe('b');
        expect(moveFocus(rows, 'c', 'ArrowRight')).toBe('c');
        expect(moveFocus(rows, 'a', 'ArrowLeft')).toBe('a');
    });

    test('entre linhas guarda a coluna, ou fica com o ultimo da linha mais curta', () => {
        expect(moveFocus(rows, 'b', 'ArrowDown')).toBe('e');
        expect(moveFocus(rows, 'c', 'ArrowDown')).toBe('e');
        expect(moveFocus(rows, 'e', 'ArrowDown')).toBe('f');
        expect(moveFocus(rows, 'f', 'ArrowUp')).toBe('d');
        expect(moveFocus(rows, 'a', 'ArrowUp')).toBe('a');
    });

    test('outra tecla, ou item fora das linhas, nao move', () => {
        expect(moveFocus(rows, 'a', 'Enter')).toBe('a');
        expect(moveFocus(rows, 'x', 'ArrowRight')).toBe('x');
    });
});

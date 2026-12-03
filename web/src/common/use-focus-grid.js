// The focus of a screen by the keys: the arrows move it over the rows, and
// Enter selects the focused item.
import { useState } from 'react';
import { moveFocus } from './focus-grid.js';
import { useKeys } from './use-keys.js';

const ENTER = 'Enter';

// rows: lists of item ids; onSelect(id) on Enter; initial, the id focused
// until the viewer moves the focus, or while the moved one is not in the
// rows. enabled false leaves the keys to someone else (a modal). Gives
// [focused, setFocused].
export function useFocusGrid(rows, onSelect, initial, enabled = true) {
    const [focused, setFocused] = useState(null);
    const current = rows.some((row) => row.includes(focused)) ? focused : firstOf(rows, initial);

    useKeys((event) => {
        if (!enabled) {
            return;
        }
        if (event.key === ENTER) {
            if (current !== null) {
                onSelect(current);
            }
            return;
        }
        const next = moveFocus(rows, current, event.key);
        if (next !== current) {
            event.preventDefault();
            setFocused(next);
        }
    });
    return [current, setFocused];
}

function firstOf(rows, initial) {
    if (rows.some((row) => row.includes(initial))) {
        return initial;
    }
    const row = rows.find((items) => items.length > 0);
    return row === undefined ? null : row[0];
}

// The focus of a screen moved by the arrows over rows of items: each row a
// list of item ids, rows of different lengths allowed.

const MOVES = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
};

// The id focused after the arrow key from current; the same id when the
// key is not an arrow or there is nothing that way. Moving between rows
// keeps the column, or takes the last item of a shorter row.
export function moveFocus(rows, current, key) {
    const move = MOVES[key];
    const position = positionOf(rows, current);
    if (move === undefined || position === null) {
        return current;
    }
    const [rowStep, columnStep] = move;
    const row = position.row + rowStep;
    if (row < 0 || row >= rows.length || rows[row].length === 0) {
        return current;
    }
    if (rowStep !== 0) {
        return rows[row][Math.min(position.column, rows[row].length - 1)];
    }
    const column = position.column + columnStep;
    if (column < 0 || column >= rows[row].length) {
        return current;
    }
    return rows[row][column];
}

function positionOf(rows, id) {
    for (let row = 0; row < rows.length; row++) {
        const column = rows[row].indexOf(id);
        if (column >= 0) {
            return { row, column };
        }
    }
    return null;
}

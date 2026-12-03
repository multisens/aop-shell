// The pop-ups of the notice element: the message of
// aop/display/layers/popup/<type>[/message] opens one; a new one replaces
// the one on screen, except the notice (info), which waits in a short
// queue; each closes at its deadline. {"close":true} on the QR code or the
// PIN is the end of the pairing (C.4.3.2, C.4.3.3) and closes the open
// pop-up of that type, and only it.

export const POPUP_TYPES = ['yesno', 'qrcode', 'pin', 'info'];
// The pop-up that takes the keys, with its two buttons.
export const YES_NO = 'yesno';
const INFO = 'info';
const CLOSABLE_TYPES = ['qrcode', 'pin'];
// Notice (C.6.14.5, Table C.74): a queue of 3, 5 s by default.
const INFO_QUEUE_MAX = 3;
const INFO_DEFAULT_TIMEOUT = 5000;

// A queue with receive(type, raw), notify(value, timeout) and
// answer(yes). onChange gets the pop-up on screen, { type, value }, or
// null; respond gets the answer of the yes/no; setTimer(fn, ms) and
// clearTimer(id) schedule the deadlines; warn gets each message ignored or
// discarded.
export function createNoticeQueue({ onChange, respond, setTimer, clearTimer, warn }) {
    let current = null;
    let timer = null;
    const infos = [];

    // An invalid message goes to warn and is ignored.
    function receive(type, raw) {
        let content;
        try {
            content = JSON.parse(raw);
        } catch (err) {
            warn(`Pop-up ${type}: mensagem ignorada (JSON invalido): ${raw}`);
            return;
        }
        if (content === null || typeof content !== 'object' || Array.isArray(content)) {
            warn(`Pop-up ${type}: mensagem ignorada (nao e objeto JSON): ${raw}`);
            return;
        }
        if (content.close === true) {
            if (CLOSABLE_TYPES.includes(type) && current !== null && current.type === type) {
                close();
            }
            return;
        }
        if (!POPUP_TYPES.includes(type) || typeof content.value !== 'string') {
            warn(`Pop-up ${type}: mensagem ignorada (tipo desconhecido ou sem "value"): ${raw}`);
            return;
        }
        if (type === INFO) {
            notify(content.value, Number(content.timeout));
            return;
        }
        present(type, content.value, Number(content.timeout));
    }

    // A notice: on screen if the element is free; otherwise in the queue,
    // or discarded with the queue full.
    function notify(value, timeout) {
        const ms = Number.isFinite(timeout) && timeout > 0 ? timeout : INFO_DEFAULT_TIMEOUT;
        if (current === null) {
            present(INFO, value, ms);
            return;
        }
        if (infos.length >= INFO_QUEUE_MAX) {
            warn(`Pop-up info: aviso descartado (fila cheia, ${INFO_QUEUE_MAX} esperando): ${value}`);
            return;
        }
        infos.push({ value, timeout: ms });
    }

    // The answer of the viewer to the yes/no on screen.
    function answer(yes) {
        if (current === null || current.type !== YES_NO) {
            return;
        }
        close();
        respond(yes);
    }

    // A replaced notice goes back to the start of the queue.
    function present(type, value, timeout) {
        if (current !== null) {
            if (current.type === INFO) {
                infos.unshift({ value: current.value, timeout: current.timeout });
            }
            hide();
        }
        current = { type, value, timeout };
        timer = setTimer(() => expire(type), timeout);
        onChange({ type, value });
    }

    // The deadline: the yes/no answers no.
    function expire(type) {
        close();
        if (type === YES_NO) {
            respond(false);
        }
    }

    function close() {
        hide();
        if (infos.length > 0) {
            const next = infos.shift();
            present(INFO, next.value, next.timeout);
        }
    }

    function hide() {
        clearTimer(timer);
        timer = null;
        current = null;
        onChange(null);
    }

    return { receive, notify, answer };
}

// The notice element, above every layer: the pop-ups of the platform. The
// yes/no takes the keys while it is on screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { EVENTS } from './event-bus.js';
import { useBus, useBusEvent } from './bus-context.js';
import { TARGETS } from './key-routing.js';
import { createNoticeQueue, YES_NO } from './notice-queue.js';
import { loadScript } from '../common/load-script.js';

const YES_NO_RESPONSE_TOPIC = 'aop/display/layers/popup/yesno/response';
const QRCODE_SCRIPT = '/js/qrcode.min.js';
const QRCODE_SIZE = 128;
const QRCODE_DARK = 'rgb(40, 40, 40)';
const QRCODE_LIGHT = 'rgb(200, 200, 200)';
const YES = 'yes';
const NO = 'no';
const HEIGHTS = { yesno: 'h-[25%]', pin: 'h-[25%]', qrcode: 'h-[40%]', info: 'h-[20%]' };

export default function NoticeElement() {
    const bus = useBus();
    const [popup, setPopup] = useState(null);
    const [focus, setFocus] = useState(YES);

    const queue = useMemo(() => createNoticeQueue({
        onChange: (current) => {
            setPopup(current);
            setFocus(YES);
            bus.publish(EVENTS.noticeCapture, current !== null && current.type === YES_NO);
        },
        respond: (yes) => bus.publish(EVENTS.publish, { topic: YES_NO_RESPONSE_TOPIC, message: String(yes) }),
        setTimer: (fn, ms) => setTimeout(fn, ms),
        clearTimer: (id) => clearTimeout(id),
        warn: (message) => console.warn(message),
    }), [bus]);

    useBusEvent(EVENTS.popup, ({ type, raw }) => queue.receive(type, raw));
    useBusEvent(EVENTS.notice, ({ value, timeout }) => queue.notify(value, timeout));
    useBusEvent(EVENTS.key, ({ target, key }) => {
        if (target !== TARGETS.notice) {
            return;
        }
        switch (key) {
            case 'ArrowLeft':
            case 'ArrowRight':
                setFocus((current) => (current === YES ? NO : YES));
                break;
            case 'Enter':
                queue.answer(focus === YES);
                break;
            default:
                break;
        }
    });

    if (popup === null) {
        return null;
    }
    return (
        <div
            id="popup"
            className={`absolute top-[5%] left-[75%] w-[22%] ${HEIGHTS[popup.type]} z-[99] flex flex-col
                items-center justify-center rounded-[1vh] bg-[rgb(66,66,66)] text-[rgb(200,200,200)]
                text-center font-[Verdana] text-[calc(1vw+0.5vh)]`}
        >
            <PopupContent popup={popup} focus={focus} />
        </div>
    );
}

// The text of the message enters as text, never as HTML: the display-name
// of /tv3/authorize is chosen by the client.
function PopupContent({ popup, focus }) {
    switch (popup.type) {
        case YES_NO:
            return (
                <>
                    <span className="mb-[1vw]">{popup.value}</span>
                    <div className="flex gap-[10px] justify-center">
                        <div id="btyes" className={buttonClass(focus === YES)}>Sim</div>
                        <div id="btno" className={buttonClass(focus === NO)}>Não</div>
                    </div>
                </>
            );
        case 'pin':
            return (
                <>
                    <span className="mb-[1vw]">Digite o pin a seguir no seu dispositivo.</span>
                    <span className="text-[calc(2vw+1vh)]">{popup.value}</span>
                </>
            );
        case 'qrcode':
            return (
                <>
                    <span className="mb-[1vw]">Escaneie o QR code abaixo com seu dispositivo.</span>
                    <QrCode text={popup.value} />
                </>
            );
        default:
            return <span>{popup.value}</span>;
    }
}

function buttonClass(focused) {
    const outline = focused ? ' outline outline-2 outline-[rgb(200,200,200)]' : '';
    return `px-4 py-2 rounded-[5px] bg-[rgb(100,100,100)]${outline}`;
}

// The QR code library draws the text, which never enters the HTML.
function QrCode({ text }) {
    const box = useRef(null);
    useEffect(() => {
        let active = true;
        loadScript(QRCODE_SCRIPT).then(() => {
            if (!active) {
                return;
            }
            box.current.replaceChildren();
            new window.QRCode(box.current, {
                text,
                width: QRCODE_SIZE,
                height: QRCODE_SIZE,
                colorDark: QRCODE_DARK,
                colorLight: QRCODE_LIGHT,
            });
        }).catch((err) => {
            console.error('QR code nao desenhado:', err);
        });
        return () => {
            active = false;
        };
    }, [text]);
    return <div id="qrcode" ref={box} className="flex justify-center my-[15px]"></div>;
}

// The creation of a profile in aop-profile-manager (8.7): the basic
// attributes of Table 7 the viewer enters. The arrows move between the
// fields; Left and Right change the value of a choice; letters and
// Backspace write the nickname; Enter turns a switch or acts a button.
import { useEffect, useState } from 'react';
import { MdClosedCaption, MdHearing, MdRecordVoiceOver, MdSignLanguage, MdSurroundSound } from 'react-icons/md';
import { act, read } from '../../common/api.js';
import { moveFocus } from '../../common/focus-grid.js';
import { useBack } from '../../common/use-back.js';
import { useKeys } from '../../common/use-keys.js';
import Screen from '../../common/screen.jsx';
import ScreenHeader from '../../common/screen-header.jsx';
import Focusable from '../../common/focusable.jsx';
import { errorText } from './profile-manager.jsx';

const COMPONENT = 'profile-manager';
// Table 7: nickname up to 20 characters.
const MAX_NICKNAME = 20;
const LANGUAGES = [{ value: 'pt-BR', label: 'Português' }, { value: 'en', label: 'Inglês' }];
const RATINGS = ['L', '10', '12', '14', '16', '18'];
const SIDES = [{ value: 'right', label: 'Direita' }, { value: 'left', label: 'Esquerda' }];
// Table 7: closedSigningWidth from 14 to 28, 28 by default.
const SIGNING_WIDTHS = Array.from({ length: 15 }, (_, i) => ({ value: 14 + i, label: `${14 + i}%` }));
const ACCESSIBILITY = [
    { field: 'closedCaptioning', label: 'Legendas', icon: MdClosedCaption },
    { field: 'closedSigning', label: 'Libras', icon: MdSignLanguage },
    { field: 'audioDescription', label: 'Audiodescrição', icon: MdRecordVoiceOver },
    { field: 'dialogEnhancement', label: 'Diálogo realçado', icon: MdSurroundSound },
    { field: 'voiceGuidance', label: 'Guia por voz', icon: MdHearing },
];
const CREATE = 'create';

const INITIAL = {
    nickname: '',
    audioLanguage: 'pt-BR',
    userInterfaceLanguage: 'pt-BR',
    parentalControl: false,
    maxContentRating: 'L',
    closedCaptioning: false,
    closedCaptioningLanguage: 'pt-BR',
    closedSigning: false,
    closedSigningSide: 'right',
    closedSigningWidth: 28,
    audioDescription: false,
    dialogEnhancement: false,
    voiceGuidance: false,
    avatar: '',
};

export default function ProfileForm() {
    const [form, setForm] = useState(INITIAL);
    const [avatars, setAvatars] = useState([]);
    const [focused, setFocused] = useState('nickname');
    const [error, setError] = useState('');

    useEffect(() => {
        read(COMPONENT, 'avatars').then((list) => {
            setAvatars(list);
            if (list.length > 0) {
                setForm((current) => ({ ...current, avatar: list[0].name }));
            }
        }).catch((err) => console.error('Avatares nao lidos:', err));
    }, []);

    const choices = choicesOf(avatars);
    const rows = rowsOf(form);
    const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    useBack(() => {
        act(COMPONENT, 'open');
        return true;
    });

    useKeys((event) => {
        const choice = choices[focused];
        if (choice !== undefined && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            event.preventDefault();
            set(focused, stepChoice(choice, form[focused], event.key === 'ArrowRight' ? 1 : -1));
            return;
        }
        if (focused === 'nickname' && typeNickname(event, form.nickname, (value) => set('nickname', value))) {
            return;
        }
        if (event.key === 'Enter') {
            enter();
            return;
        }
        const next = moveFocus(rows, focused, event.key);
        if (next !== focused) {
            event.preventDefault();
            setFocused(next);
        }
    });

    async function enter() {
        if (focused === CREATE) {
            const answer = await act(COMPONENT, 'create', payloadOf(form));
            if (!answer.ok) {
                setError(errorText(answer.body));
                return;
            }
            await act(COMPONENT, 'open');
            return;
        }
        if (focused.startsWith('rating-')) {
            set('maxContentRating', focused.slice('rating-'.length));
            return;
        }
        if (typeof form[focused] === 'boolean') {
            set(focused, !form[focused]);
        }
    }

    return (
        <Screen header={<ScreenHeader title="Criando o perfil" />}>
            <div className="grid grid-cols-[10fr,3fr] gap-8 flex-1 min-h-0">
                <div className="flex flex-col gap-6 bg-zinc-800 rounded-lg px-8 py-8 text-2xl overflow-hidden">
                    <Focusable id="nickname" focused={focused === 'nickname'} className="rounded-md">
                        <div className="border-2 border-white rounded-md p-4 min-h-[4rem]">
                            {form.nickname || <span className="text-zinc-500">Apelido do perfil (obrigatório)</span>}
                        </div>
                    </Focusable>
                    <div className="flex gap-6">
                        <Choice id="audioLanguage" label="Áudio" focused={focused} choice={choices.audioLanguage}
                            value={form.audioLanguage} />
                        <Choice id="userInterfaceLanguage" label="Interface" focused={focused}
                            choice={choices.userInterfaceLanguage} value={form.userInterfaceLanguage} />
                    </div>
                    <div className="flex items-center gap-6">
                        <Switch id="parentalControl" label="Controle parental" focused={focused}
                            on={form.parentalControl} />
                        {form.parentalControl ? RATINGS.map((rating) => (
                            <Focusable key={rating} id={`rating-${rating}`} focused={focused === `rating-${rating}`}
                                className="rounded-md">
                                <span className={ratingClass(form.maxContentRating === rating)}>{rating}</span>
                            </Focusable>
                        )) : null}
                    </div>
                    <div className="flex justify-between">
                        {ACCESSIBILITY.map(({ field, label, icon: Icon }) => (
                            <Focusable key={field} id={field} focused={focused === field} className="rounded-lg">
                                <div className={`flex flex-col items-center gap-2 p-3 rounded-lg ${switchColor(form[field])}`}>
                                    <Icon size={48} />
                                    <span className="text-lg">{label}</span>
                                </div>
                            </Focusable>
                        ))}
                    </div>
                    <div className="flex gap-6">
                        {form.closedCaptioning ? (
                            <Choice id="closedCaptioningLanguage" label="Legendas" focused={focused}
                                choice={choices.closedCaptioningLanguage} value={form.closedCaptioningLanguage} />
                        ) : null}
                        {form.closedSigning ? (
                            <Choice id="closedSigningSide" label="Janela de Libras" focused={focused}
                                choice={choices.closedSigningSide} value={form.closedSigningSide} />
                        ) : null}
                        {form.closedSigning ? (
                            <Choice id="closedSigningWidth" label="Largura" focused={focused}
                                choice={choices.closedSigningWidth} value={form.closedSigningWidth} />
                        ) : null}
                    </div>
                    {error ? <span className="text-red-400">{error}</span> : null}
                </div>
                <div className="flex flex-col items-center justify-center gap-8">
                    <Focusable id="avatar" focused={focused === 'avatar'} className="rounded-lg">
                        <div className="flex flex-col items-center gap-4 p-4">
                            {avatarImage(avatars, form.avatar)}
                            <span className="text-2xl">◀ Avatar ▶</span>
                        </div>
                    </Focusable>
                    <Focusable id={CREATE} focused={focused === CREATE} className="rounded-lg">
                        <span className="block px-8 py-4 rounded-lg bg-green-700 text-2xl font-semibold">Criar perfil</span>
                    </Focusable>
                </div>
            </div>
        </Screen>
    );
}

// A choice among options: Left and Right change it.
function Choice({ id, label, focused, choice, value }) {
    const option = choice.find((item) => item.value === value);
    return (
        <Focusable id={id} focused={focused === id} className="rounded-md">
            <div className="flex items-center gap-4 border-2 border-white rounded-md px-4 py-3">
                <span className="text-zinc-300">{label}:</span>
                <span>◀ {option ? option.label : ''} ▶</span>
            </div>
        </Focusable>
    );
}

function Switch({ id, label, focused, on }) {
    return (
        <Focusable id={id} focused={focused === id} className="rounded-md">
            <span className={`block px-4 py-3 rounded-md ${switchColor(on)}`}>{label}: {on ? 'sim' : 'não'}</span>
        </Focusable>
    );
}

function avatarImage(avatars, name) {
    const avatar = avatars.find((item) => item.name === name);
    if (avatar === undefined) {
        return null;
    }
    return <img src={avatar.image} alt={avatar.label} className="w-40 h-40 rounded-full" />;
}

// The options of each choice of the form.
function choicesOf(avatars) {
    return {
        audioLanguage: LANGUAGES,
        userInterfaceLanguage: LANGUAGES,
        closedCaptioningLanguage: LANGUAGES,
        closedSigningSide: SIDES,
        closedSigningWidth: SIGNING_WIDTHS,
        avatar: avatars.map((item) => ({ value: item.name, label: item.label })),
    };
}

// The rows of the focus, with the fields that apply to the form as it is.
function rowsOf(form) {
    const rows = [['nickname'], ['audioLanguage', 'userInterfaceLanguage']];
    const parental = ['parentalControl'];
    if (form.parentalControl) {
        parental.push(...RATINGS.map((rating) => `rating-${rating}`));
    }
    rows.push(parental);
    rows.push(ACCESSIBILITY.map((item) => item.field));
    const details = [];
    if (form.closedCaptioning) {
        details.push('closedCaptioningLanguage');
    }
    if (form.closedSigning) {
        details.push('closedSigningSide', 'closedSigningWidth');
    }
    if (details.length > 0) {
        rows.push(details);
    }
    rows.push(['avatar'], [CREATE]);
    return rows;
}

// The next option, in the given direction, around the ends.
function stepChoice(choice, value, direction) {
    if (choice.length === 0) {
        return value;
    }
    const index = choice.findIndex((item) => item.value === value);
    const next = (index + direction + choice.length) % choice.length;
    return choice[next].value;
}

// A printable key writes the nickname, Backspace erases; true when the key
// was used.
function typeNickname(event, nickname, write) {
    if (event.key === 'Backspace') {
        write(nickname.slice(0, -1));
        return true;
    }
    if (event.key.length === 1 && nickname.length < MAX_NICKNAME) {
        write(nickname + event.key);
        return true;
    }
    return false;
}

// Table 7: the attributes that apply, as the create route takes them.
export function payloadOf(form) {
    return {
        nickname: form.nickname,
        avatar: form.avatar,
        parentalControl: form.parentalControl,
        maxContentRating: form.parentalControl ? form.maxContentRating : undefined,
        audioLanguage: form.audioLanguage,
        userInterfaceLanguage: form.userInterfaceLanguage,
        closedCaptioning: form.closedCaptioning,
        closedCaptioningLanguage: form.closedCaptioning ? form.closedCaptioningLanguage : undefined,
        closedSigning: form.closedSigning,
        closedSigningSide: form.closedSigning ? form.closedSigningSide : undefined,
        closedSigningWidth: form.closedSigning ? form.closedSigningWidth : undefined,
        audioDescription: form.audioDescription,
        dialogEnhancement: form.dialogEnhancement,
        voiceGuidance: form.voiceGuidance,
    };
}

function ratingClass(selected) {
    const color = selected ? 'bg-sky-600' : 'bg-zinc-700';
    return `block px-4 py-3 rounded-md font-bold ${color}`;
}

function switchColor(on) {
    return on ? 'bg-sky-700' : 'bg-zinc-700';
}

// The profile chooser of aop-profile-manager (8.7): the registered profiles,
// the new profile and the removal of a profile, never of the only one.
import { useCallback, useEffect, useState } from 'react';
import { act, read } from '../../common/api.js';
import { useFocusGrid } from '../../common/use-focus-grid.js';
import { useBack } from '../../common/use-back.js';
import { useKeys } from '../../common/use-keys.js';
import Screen from '../../common/screen.jsx';
import ScreenHeader from '../../common/screen-header.jsx';
import Focusable from '../../common/focusable.jsx';
import ProfileCard from './profile-card.jsx';

const COMPONENT = 'profile-manager';
const NEW_CARD = 'new';
const REMOVE_PREFIX = 'remove-';

export default function ProfileManager() {
    const [profiles, setProfiles] = useState([]);
    // The removal being confirmed: { id, nickname, error }, or null.
    const [removal, setRemoval] = useState(null);

    const load = useCallback(async () => {
        setProfiles(await read(COMPONENT, 'profiles'));
    }, []);
    useEffect(() => {
        load().catch((err) => console.error('Perfis nao lidos:', err));
    }, [load]);

    const removable = profiles.length > 1;
    const rows = [[...profiles.map((profile) => profile.id), NEW_CARD]];
    if (removable) {
        rows.push(profiles.map((profile) => REMOVE_PREFIX + profile.id));
    }

    const [focused] = useFocusGrid(rows, (id) => {
        if (id === NEW_CARD) {
            act(COMPONENT, 'new');
        } else if (id.startsWith(REMOVE_PREFIX)) {
            const profile = profiles.find((item) => REMOVE_PREFIX + item.id === id);
            setRemoval({ id: profile.id, nickname: profile.nickname, error: '' });
        } else {
            act(COMPONENT, 'select', { id });
        }
    }, NEW_CARD, removal === null);

    useBack(() => {
        if (removal === null) {
            return false;
        }
        setRemoval(null);
        return true;
    });

    // Enter in the confirmation removes; the list is read again.
    useKeys(async (event) => {
        if (removal === null || event.key !== 'Enter') {
            return;
        }
        const answer = await act(COMPONENT, 'remove', { id: removal.id });
        if (!answer.ok) {
            setRemoval({ ...removal, error: errorText(answer.body) });
            return;
        }
        setRemoval(null);
        await load();
    });

    return (
        <Screen header={<ScreenHeader title="Quem está assistindo?" />}>
            <div className="flex-1 flex flex-col items-center justify-center gap-y-8">
                <div className="flex gap-x-8">
                    {profiles.map((profile) => (
                        <div key={profile.id} className="flex flex-col items-center gap-y-4">
                            <ProfileCard id={profile.id} focused={focused === profile.id} profile={profile} />
                            {removable ? (
                                <Focusable id={REMOVE_PREFIX + profile.id} focused={focused === REMOVE_PREFIX + profile.id}
                                    className="rounded-lg">
                                    <span className="px-4 py-2 text-xl text-zinc-300">Remover</span>
                                </Focusable>
                            ) : null}
                        </div>
                    ))}
                    <ProfileCard id={NEW_CARD} focused={focused === NEW_CARD} profile={null} />
                </div>
            </div>
            {removal === null ? null : <RemovalConfirmation removal={removal} />}
        </Screen>
    );
}

// The nickname goes in as text, never as HTML.
function RemovalConfirmation({ removal }) {
    return (
        <div id="confirm" className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="flex flex-col gap-y-6 items-center bg-zinc-800 rounded-lg px-16 py-12 text-2xl">
                <span>Remover o perfil <strong>{removal.nickname}</strong>?</span>
                <span className="text-zinc-400">Enter remove · Voltar cancela</span>
                {removal.error ? <span className="text-red-400">{removal.error}</span> : null}
            </div>
        </div>
    );
}

// 400 carries {error: message}; a platform failure, {error: 200,
// description} (C.3.2 format).
export function errorText(body) {
    if (typeof body.error === 'string') {
        return body.error;
    }
    return body.description || 'Falha da plataforma';
}

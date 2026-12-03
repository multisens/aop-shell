// The card of a profile in the chooser: the avatar and the nickname; the
// card of a new profile has the plus sign.
import { FaPlus } from 'react-icons/fa6';
import Focusable from '../../common/focusable.jsx';

export default function ProfileCard({ id, focused, profile }) {
    return (
        <Focusable id={id} focused={focused} className="rounded-xl">
            <div className="flex flex-col items-center justify-center gap-6 w-64 h-72 rounded-xl border-2
                border-zinc-500 bg-neutral-900 text-2xl font-semibold">
                {profile ? <img src={profile.avatar} alt="" className="w-36 h-36 rounded-full" /> : null}
                {profile ? <span>{profile.nickname}</span> : null}
                {profile ? null : <FaPlus size={120} className="text-green-500" />}
                {profile ? null : <span>Novo perfil</span>}
            </div>
        </Focusable>
    );
}

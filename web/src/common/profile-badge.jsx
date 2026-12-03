// The current profile in the header: the nickname and the avatar, a
// focusable item that leads to the profile chooser.
import Focusable from './focusable.jsx';

export const PROFILE_BADGE = 'profile-badge';

export default function ProfileBadge({ profile, focused }) {
    if (profile === null) {
        return null;
    }
    return (
        <Focusable id={PROFILE_BADGE} focused={focused} className="ml-auto rounded-xl">
            <div className="flex items-center gap-x-4 px-4 py-2">
                <span className="text-2xl font-semibold text-sky-400">{profile.nickname}</span>
                <img src={profile.avatar} alt="" className="w-20 h-20 rounded-full" />
            </div>
        </Focusable>
    );
}

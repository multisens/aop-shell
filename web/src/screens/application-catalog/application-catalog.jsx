// The Application Catalog of aop-application-catalog (8.2): the items aop-cc
// computed, in order, a grouping as one card, with the menu of the platform
// screens and the current profile.
import { useEffect, useState } from 'react';
import { act, read } from '../../common/api.js';
import { useFocusGrid } from '../../common/use-focus-grid.js';
import { useBack } from '../../common/use-back.js';
import Screen from '../../common/screen.jsx';
import ScreenHeader from '../../common/screen-header.jsx';
import MenuBar, { MENU_ITEMS } from '../../common/menu-bar.jsx';
import ProfileBadge, { PROFILE_BADGE } from '../../common/profile-badge.jsx';
import { openMenuItem } from '../../common/menu-actions.js';
import ServiceCard from './service-card.jsx';
import GroupingModal from './grouping-modal.jsx';

const COMPONENT = 'application-catalog';
const CARDS_PER_ROW = 6;

export default function ApplicationCatalog() {
    const [items, setItems] = useState([]);
    const [profile, setProfile] = useState(null);
    const [grouping, setGrouping] = useState(null);

    useEffect(() => {
        read(COMPONENT, 'items').then(setItems).catch((err) => console.error('Catalogo nao lido:', err));
        read('profile-manager', 'current').then(setProfile).catch((err) => console.error('Perfil nao lido:', err));
    }, []);

    const header = [...MENU_ITEMS.map((item) => item.id), PROFILE_BADGE];
    const cards = items.map((item) => item.serviceContextId);
    const rows = [header, ...chunks(cards, CARDS_PER_ROW)];
    const firstCard = cards.length > 0 ? cards[0] : MENU_ITEMS[0].id;

    const [focused] = useFocusGrid(rows, (id) => {
        if (id === PROFILE_BADGE) {
            act('profile-manager', 'open');
            return;
        }
        if (openMenuItem(id)) {
            return;
        }
        const item = items.find((entry) => entry.serviceContextId === id);
        if (item.members === null) {
            act(COMPONENT, 'select', { id });
        } else {
            setGrouping(item);
        }
    }, firstCard, grouping === null);

    const [memberFocused] = useFocusGrid(grouping === null ? [] : [grouping.members.map((m) => m.serviceContextId)],
        (id) => act(COMPONENT, 'select', { id }), null, grouping !== null);

    useBack(() => {
        if (grouping === null) {
            return false;
        }
        setGrouping(null);
        return true;
    });

    return (
        <Screen header={(
            <ScreenHeader>
                <MenuBar current="menu-catalog" focused={focused} />
                <ProfileBadge profile={profile} focused={focused === PROFILE_BADGE} />
            </ScreenHeader>
        )}>
            <div className="flex flex-wrap gap-x-6 gap-y-8 pt-8 px-4 overflow-hidden">
                {items.map((item) => (
                    <ServiceCard key={item.serviceContextId} item={item} focused={focused === item.serviceContextId} />
                ))}
            </div>
            {grouping === null ? null : <GroupingModal item={grouping} focused={memberFocused} />}
        </Screen>
    );
}

function chunks(list, size) {
    const rows = [];
    for (let i = 0; i < list.length; i += size) {
        rows.push(list.slice(i, i + size));
    }
    return rows;
}

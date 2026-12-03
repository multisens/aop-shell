// The menu of the screens of the platform: the Application Catalog, the
// program guide (EPG), the content guide (ECG) and the history of
// authorizations.
import { IoMenu } from 'react-icons/io5';
import Focusable from './focusable.jsx';

export const MENU_ITEMS = [
    { id: 'menu-catalog', label: 'Catálogo de apps' },
    { id: 'menu-epg', label: 'Guia de programação' },
    { id: 'menu-ecg', label: 'Guia de conteúdos' },
    { id: 'menu-access-panel', label: 'Autorizações' },
];

// current: the id of the item of the screen; focused: the id with the focus.
export default function MenuBar({ current, focused }) {
    return (
        <nav className="flex gap-x-4 items-center bg-zinc-800 rounded-lg px-8 py-3">
            <IoMenu size={35} />
            {MENU_ITEMS.map((item) => (
                <Focusable key={item.id} id={item.id} focused={focused === item.id} className="rounded-lg">
                    <div className={`rounded-lg py-2 px-4 text-2xl font-semibold ${menuColor(item.id === current)}`}>
                        {item.label}
                    </div>
                </Focusable>
            ))}
        </nav>
    );
}

function menuColor(isCurrent) {
    return isCurrent ? 'bg-blue-900 text-white' : 'text-zinc-300';
}

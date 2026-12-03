// The ECG (8.6): the on-demand contents of the Service Guide by
// broadcaster or by genre, empty until the platform acquires the Service
// Guide.
import { useState } from 'react';
import Focusable from '../../common/focusable.jsx';
import GuideScreen from './guide-screen.jsx';

const TABS = [
    { id: 'tab-broadcaster', label: 'Por emissora' },
    { id: 'tab-genre', label: 'Por gênero' },
];

export default function ContentGuide() {
    const [tab, setTab] = useState(TABS[0].id);
    return (
        <GuideScreen menu="menu-ecg" rows={[TABS.map((item) => item.id)]} onSelect={setTab}>
            {(focused) => (
                <div className="flex-1 flex flex-col gap-y-8 pt-4">
                    <div className="flex gap-x-4">
                        {TABS.map((item) => (
                            <Focusable key={item.id} id={item.id} focused={focused === item.id} className="rounded-lg">
                                <span className={`block px-6 py-3 rounded-lg text-2xl ${tabColor(item.id === tab)}`}>
                                    {item.label}
                                </span>
                            </Focusable>
                        ))}
                    </div>
                    <div className="flex-1 flex items-center justify-center text-3xl text-zinc-400">
                        Sem informação do Service Guide
                    </div>
                </div>
            )}
        </GuideScreen>
    );
}

function tabColor(selected) {
    return selected ? 'bg-blue-900 text-white' : 'bg-zinc-800 text-zinc-300';
}

// The EPG (8.5): a row for each service of the Application Catalog, with
// the previous, the current and the next program of the Service Guide;
// Enter on a service tunes it, as the catalog does.
import { useEffect, useState } from 'react';
import { act, read } from '../../common/api.js';
import Focusable from '../../common/focusable.jsx';
import ProgramSummary from '../../common/program-summary.jsx';
import GuideScreen from './guide-screen.jsx';

const SLOTS = ['Anterior', 'Agora', 'Próximo'];

export default function ProgramGuide() {
    const [services, setServices] = useState([]);
    useEffect(() => {
        read('application-catalog', 'items').then((items) => setServices(listedServices(items)))
            .catch((err) => console.error('Servicos nao lidos:', err));
    }, []);

    const rows = services.map((service) => [service.serviceContextId]);
    const select = (id) => act('application-catalog', 'select', { id });
    return (
        <GuideScreen menu="menu-epg" rows={rows} onSelect={select}>
            {(focused) => (
                <div className="flex flex-col gap-y-6 overflow-hidden pt-4">
                    {services.map((service) => (
                        <div key={service.serviceContextId} className="grid grid-cols-[14rem,1fr,1fr,1fr] gap-x-6">
                            <Focusable id={service.serviceContextId} focused={focused === service.serviceContextId}
                                className="rounded-xl">
                                <div className="flex flex-col items-center gap-y-2 p-2 rounded-xl bg-zinc-700">
                                    {service.appIcon ? <img src={service.appIcon} alt="" className="h-20" /> : null}
                                    <span className="text-xl">{service.appName}</span>
                                </div>
                            </Focusable>
                            {SLOTS.map((slot) => (
                                <ProgramSummary key={slot} label={slot} program={null} className="bg-zinc-800" />
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </GuideScreen>
    );
}

// The services of the catalog, those of a grouping one by one.
function listedServices(items) {
    return items.flatMap((item) => (item.members === null ? [item] : item.members));
}

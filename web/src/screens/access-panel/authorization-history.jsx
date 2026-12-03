// The menu of the history of authorizations of aop-access-panel (C.4.2.2):
// each client that asked for authorization, with its state; an authorized
// one can be blocked, a blocked one that was once authorized unblocked, and
// any entry removed.
import { useCallback, useEffect, useState } from 'react';
import { act, read } from '../../common/api.js';
import { useFocusGrid } from '../../common/use-focus-grid.js';
import { useBack } from '../../common/use-back.js';
import Screen from '../../common/screen.jsx';
import ScreenHeader from '../../common/screen-header.jsx';
import MenuBar, { MENU_ITEMS } from '../../common/menu-bar.jsx';
import { openMenuItem } from '../../common/menu-actions.js';
import Focusable from '../../common/focusable.jsx';
import { errorText } from '../profile-manager/profile-manager.jsx';

const COMPONENT = 'access-panel';
const SEPARATOR = '|';

export default function AuthorizationHistory() {
    const [clients, setClients] = useState([]);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        setClients(await read(COMPONENT, 'clients'));
    }, []);
    useEffect(() => {
        load().catch((err) => console.error('Historico nao lido:', err));
    }, [load]);

    const clientRows = clients.map((client) => actionsOf(client).map((action) => idOf(client, action)));
    const rows = [MENU_ITEMS.map((item) => item.id), ...clientRows];
    const firstAction = clients.length > 0 ? idOf(clients[0], actionsOf(clients[0])[0]) : 'menu-access-panel';

    const [focused] = useFocusGrid(rows, async (id) => {
        if (openMenuItem(id)) {
            return;
        }
        const [operation, clientId] = id.split(SEPARATOR);
        const answer = await act(COMPONENT, operation, { clientId });
        setError(answer.ok ? '' : errorText(answer.body));
        await load();
    }, firstAction);

    useBack(() => {
        act(COMPONENT, 'back');
        return true;
    });

    return (
        <Screen header={<ScreenHeader><MenuBar current="menu-access-panel" focused={focused} /></ScreenHeader>}>
            <h2 className="text-3xl font-semibold py-4">Histórico de autorizações</h2>
            {error ? <span className="text-xl text-red-400 pb-4">{error}</span> : null}
            {clients.length === 0 ? (
                <span className="text-2xl text-zinc-400">Nenhum cliente pediu autorização.</span>
            ) : null}
            <div className="flex flex-col gap-y-4 overflow-hidden">
                {clients.map((client) => (
                    <div key={client.clientId} className="flex items-center gap-x-6 rounded-lg bg-zinc-800 px-6 py-4">
                        <div className="flex flex-col flex-1 min-w-0">
                            <span className="text-2xl truncate">{client.displayName}</span>
                            <span className="text-lg text-zinc-400 truncate">{client.clientId}</span>
                        </div>
                        <span className={`text-xl ${client.authorized ? 'text-green-400' : 'text-red-400'}`}>
                            {client.authorized ? 'Autorizado' : 'Bloqueado'}
                        </span>
                        {actionsOf(client).map((action) => (
                            <Focusable key={action.operation} id={idOf(client, action)}
                                focused={focused === idOf(client, action)} className="rounded-lg">
                                <span className="block px-5 py-2 rounded-lg bg-zinc-700 text-xl">{action.label}</span>
                            </Focusable>
                        ))}
                    </div>
                ))}
            </div>
        </Screen>
    );
}

// What the viewer can do with the entry (C.4.2.2): a client refused at the
// first request can only be removed.
function actionsOf(client) {
    const actions = [];
    if (client.authorized) {
        actions.push({ operation: 'block', label: 'Bloquear' });
    } else if (client.everAuthorized) {
        actions.push({ operation: 'unblock', label: 'Desbloquear' });
    }
    actions.push({ operation: 'remove', label: 'Apagar' });
    return actions;
}

function idOf(client, action) {
    return `${action.operation}${SEPARATOR}${client.clientId}`;
}

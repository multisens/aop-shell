// The screens of the interface layer with the routes of the shell by a
// double: the keys the TV page dispatches on their document, the data they
// read and the actions they ask for.
import { act as reactAct, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import ProfileManager from './profile-manager/profile-manager.jsx';
import ProfileForm, { payloadOf } from './profile-manager/profile-form.jsx';
import ApplicationCatalog from './application-catalog/application-catalog.jsx';
import BootstrapApplication from './bootstrap-application/bootstrap-application.jsx';

const ICON = 'data:image/svg+xml;base64,PHN2Zy8+';
const INJECTION = '<img src=x onerror="window.__injetado=1">';
let routes;
let actions;

// GET answers routes[path]; POST is recorded and answers answers[path].
function fakeFetch(answers = {}) {
    actions = [];
    return vi.fn(async (url, options) => {
        const path = url.replace('/api/', '');
        if (options && options.method === 'POST') {
            actions.push([path, JSON.parse(options.body)]);
            const answer = answers[path] || { status: 200, body: {} };
            return { ok: answer.status < 300, status: answer.status, json: async () => answer.body };
        }
        return { ok: true, status: 200, json: async () => routes[path] };
    });
}

async function show(element, url = '/') {
    let view;
    await reactAct(async () => {
        view = render(<MemoryRouter initialEntries={[url]}>{element}</MemoryRouter>);
    });
    return view;
}

async function press(key) {
    await reactAct(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    });
}

beforeEach(() => {
    routes = {
        'profile-manager/profiles': [
            { id: 'p1', nickname: INJECTION, avatar: ICON },
            { id: 'p2', nickname: 'Maria', avatar: ICON },
        ],
        'profile-manager/current': { id: 'p2', nickname: 'Maria', avatar: ICON },
        'profile-manager/avatars': [{ name: 'azul.svg', label: 'Azul', image: ICON }],
        'application-catalog/items': [
            { serviceContextId: 's1', appName: 'Um', appIcon: ICON, members: null },
            { serviceContextId: 's2', appName: 'Grupo', appIcon: ICON,
                members: [{ serviceContextId: 's2', appName: 'Grupo', appIcon: ICON },
                    { serviceContextId: 's3', appName: 'Tres', appIcon: ICON }] },
        ],
    };
    globalThis.fetch = fakeFetch();
});
afterEach(() => cleanup());

describe('gestor de perfis', () => {
    test('o apelido entra como texto; Enter no cartao escolhe o perfil', async () => {
        const view = await show(<ProfileManager />);
        expect(view.container.textContent).toContain(INJECTION);
        expect(view.container.querySelector('img[src="x"]')).toBeNull();
        await press('ArrowLeft');
        await press('Enter');
        expect(actions).toEqual([['profile-manager/select', { id: 'p2' }]]);
    });

    test('remover pede confirmacao; Voltar cancela; Enter remove e le a lista de novo', async () => {
        const view = await show(<ProfileManager />);
        await press('ArrowLeft');
        await press('ArrowDown');
        await press('Enter');
        expect(view.container.querySelector('#confirm')).not.toBeNull();
        await press('BrowserBack');
        expect(view.container.querySelector('#confirm')).toBeNull();
        await press('Enter');
        globalThis.fetch.mockClear();
        await press('Enter');
        expect(actions).toEqual([['profile-manager/remove', { id: 'p2' }]]);
        expect(globalThis.fetch).toHaveBeenCalledWith('/api/profile-manager/profiles');
    });
});

describe('criacao de perfil', () => {
    test('letras escrevem o apelido; Criar envia os atributos da Tabela 7 e volta ao seletor', async () => {
        await show(<ProfileForm />);
        for (const key of ['A', 'n', 'a', 'x', 'Backspace']) {
            await press(key);
        }
        for (let i = 0; i < 6; i++) {
            await press('ArrowDown');
        }
        await press('Enter');
        expect(actions[0]).toEqual(['profile-manager/create', payloadOf({
            nickname: 'Ana', audioLanguage: 'pt-BR', userInterfaceLanguage: 'pt-BR', parentalControl: false,
            maxContentRating: 'L', closedCaptioning: false, closedCaptioningLanguage: 'pt-BR', closedSigning: false,
            closedSigningSide: 'right', closedSigningWidth: 28, audioDescription: false, dialogEnhancement: false,
            voiceGuidance: false, avatar: 'azul.svg' })]);
        expect(actions[1]).toEqual(['profile-manager/open', {}]);
    });

    test('so os atributos que se aplicam: maxContentRating com controle parental, janela de Libras com Libras', () => {
        const payload = payloadOf({ nickname: 'A', parentalControl: false, maxContentRating: '12', closedSigning: false,
            closedSigningSide: 'left', closedSigningWidth: 20, closedCaptioning: false });
        expect(payload.maxContentRating).toBeUndefined();
        expect(payload.closedSigningSide).toBeUndefined();
        expect(payload.closedCaptioningLanguage).toBeUndefined();
    });
});

describe('Application Catalog', () => {
    test('o agrupamento abre os membros; Enter num membro escolhe o servico; Voltar fecha', async () => {
        const view = await show(<ApplicationCatalog />);
        await press('ArrowRight');
        await press('Enter');
        expect(view.container.textContent).toContain('Tres');
        await press('BrowserBack');
        expect(view.container.textContent).not.toContain('Tres');
        await press('Enter');
        await press('ArrowRight');
        await press('Enter');
        expect(actions).toEqual([['application-catalog/select', { id: 's3' }]]);
    });
});

describe('Bootstrap Application', () => {
    test('abre as informacoes do servico; Enter poe em tela cheia', async () => {
        globalThis.fetch = fakeFetch({ 'bootstrap-application/open': { status: 200, body: {
            appName: 'Canal', appDescription: 'Desc', appIcon: ICON, backgroundColor: '#000000',
            foregroundColor: '#ffffff' } } });
        const view = await show(<BootstrapApplication />, '/bootstrap-application');
        expect(actions[0]).toEqual(['bootstrap-application/open', {}]);
        expect(view.container.textContent).toContain('Canal');
        await press('Enter');
        expect(actions.at(-1)).toEqual(['bootstrap-application/fullscreen', {}]);
    });
});

describe('guias', () => {
    test('EPG: uma linha por servico, os do agrupamento um a um; Enter num servico o sintoniza', async () => {
        const { default: ProgramGuide } = await import('./service-guide/program-guide.jsx');
        const view = await show(<ProgramGuide />, '/epg');
        expect(view.container.textContent).toContain('Tres');
        expect(view.container.textContent).toContain('Sem informação do Service Guide');
        await press('ArrowDown');
        await press('ArrowDown');
        await press('Enter');
        expect(actions).toEqual([['application-catalog/select', { id: 's2' }]]);
        await press('BrowserBack');
        expect(actions.at(-1)).toEqual(['service-guide/back', {}]);
    });
});

describe('historico de autorizacoes', () => {
    test('autorizado: Bloquear e Apagar; recusado no primeiro pedido: so Apagar; Enter age e le de novo', async () => {
        routes['access-panel/clients'] = [
            { clientId: 'a', displayName: INJECTION, authorized: true, everAuthorized: true },
            { clientId: 'c', displayName: 'Recusado', authorized: false, everAuthorized: false },
        ];
        const { default: AuthorizationHistory } = await import('./access-panel/authorization-history.jsx');
        const view = await show(<AuthorizationHistory />, '/access-panel');
        expect(view.container.textContent).toContain(INJECTION);
        expect(view.container.querySelector('img[src="x"]')).toBeNull();
        expect(view.container.querySelector('[id="block|a"]')).not.toBeNull();
        expect(view.container.querySelector('[id="unblock|c"]')).toBeNull();
        expect(view.container.querySelector('[id="remove|c"]')).not.toBeNull();
        globalThis.fetch.mockClear();
        await press('Enter');
        expect(actions).toEqual([['access-panel/block', { clientId: 'a' }]]);
        expect(globalThis.fetch).toHaveBeenCalledWith('/api/access-panel/clients');
    });
});

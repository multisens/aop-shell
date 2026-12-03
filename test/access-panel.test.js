// aop-access-panel: the history of authorizations (C.4.2.2) over the state
// tv3ws keeps, with Redis and the core by doubles: the entries, block,
// unblock and remove, and the notice after the write of whoever loses its
// authorization.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const Module = require('module');
const express = require('express');

// --- doubles -----------------------------------------------------------------
const sets = { 'clients:authorized': new Set(), 'clients:blocked': new Set() };
const records = new Set();
let names = {};
const log = [];
const fakeRedis = {
    status: 'ready',
    once() {},
    async smembers(k) { return [...sets[k]]; },
    async sismember(k, m) { return sets[k].has(m) ? 1 : 0; },
    async hgetall() { return { ...names }; },
    async exists(k) { return records.has(k.replace('client:', '')) ? 1 : 0; },
    async call(cmd, name, numkeys, id) {
        log.push(name);
        switch (name) {
            case 'tv30_client_block':
                sets['clients:authorized'].delete(id);
                sets['clients:blocked'].add(id);
                return 1;
            case 'tv30_client_unblock':
                if (!sets['clients:blocked'].has(id) || !records.has(id)) {
                    return 0;
                }
                sets['clients:blocked'].delete(id);
                sets['clients:authorized'].add(id);
                return 1;
            case 'tv30_client_remove':
                sets['clients:authorized'].delete(id);
                sets['clients:blocked'].delete(id);
                records.delete(id);
                delete names[id];
                return 1;
            default:
                throw new Error(`${name}: nao suportado pelo duble`);
        }
    },
};
function stub(rel, exports) {
    const file = require.resolve(path.join(__dirname, '..', 'src', rel));
    const m = new Module(file);
    m.filename = file;
    m.loaded = true;
    m.exports = exports;
    require.cache[file] = m;
}
stub('redis-client', fakeRedis);
stub('core', {
    GUI: { access_panel: '/access-panel' },
    setDisplayGui() {},
    showPreviousScreen() {},
    announceClientBlocked: (id) => log.push(`announce ${id}`),
});
const router = require('../src/modules/access-panel');
const { platformErrorHandler } = require('../src/http-error');

async function withPanel(fn) {
    const app = express();
    app.use(express.json());
    app.use('/api/access-panel', router);
    app.use(platformErrorHandler);
    const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const base = `http://127.0.0.1:${server.address().port}/api/access-panel`;
    const post = async (op, clientId) => {
        const res = await fetch(`${base}/${op}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId }) });
        return { status: res.status, body: await res.json() };
    };
    const list = async () => (await fetch(`${base}/clients`)).json();
    try {
        await fn(post, list);
    } finally {
        await new Promise((r) => server.close(r));
    }
}

test('historico: autorizado, bloqueado depois de autorizado e recusado no primeiro pedido, pelo nome', async () => {
    sets['clients:authorized'] = new Set(['a']);
    sets['clients:blocked'] = new Set(['b', 'c']);
    records.clear();
    ['a', 'b'].forEach((id) => records.add(id));
    names = { a: 'Celular', b: 'Tablet' };
    await withPanel(async (post, list) => {
        assert.deepEqual(await list(), [
            { clientId: 'c', displayName: 'c', authorized: false, everAuthorized: false },
            { clientId: 'a', displayName: 'Celular', authorized: true, everAuthorized: true },
            { clientId: 'b', displayName: 'Tablet', authorized: false, everAuthorized: true },
        ]);
    });
});

test('bloquear grava e depois avisa; desbloquear so quem ja foi autorizado; apagar um autorizado avisa', async () => {
    sets['clients:authorized'] = new Set(['a', 'd']);
    sets['clients:blocked'] = new Set(['c']);
    records.clear();
    ['a', 'd'].forEach((id) => records.add(id));
    names = {};
    log.length = 0;
    await withPanel(async (post) => {
        assert.equal((await post('block', 'a')).status, 200);
        assert.deepEqual(log, ['tv30_client_block', 'announce a']);
        assert.equal((await post('block', 'a')).status, 400, 'ja bloqueado');
        assert.equal((await post('unblock', 'a')).status, 200);
        assert.ok(sets['clients:authorized'].has('a'));
        const refused = await post('unblock', 'c');
        assert.equal(refused.status, 400);
        assert.match(refused.body.error, /nunca foi autorizado/);
        log.length = 0;
        await post('remove', 'd');
        await post('remove', 'c');
        assert.deepEqual(log, ['tv30_client_remove', 'announce d', 'tv30_client_remove']);
        assert.equal((await post('remove', '')).status, 400);
    });
});

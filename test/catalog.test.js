// aop-application-catalog in the shell: the reading of the catalog that
// aop-cc writes in services:announced, in the order of the position, each
// grouping as one item, and the screen, with Redis by a double.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const Module = require('module');
const express = require('express');

// --- doubles -----------------------------------------------------------------
// services:announced as a Map; tipoErrado makes the reads answer WRONGTYPE,
// as the set of the previous schema version.
let anunciados = new Map();
let tipoErrado = false;
let fora = false;
const fakeRedis = {
    status: 'ready',
    once() {},
    async hgetall(k) {
        if (fora) throw new Error('redis indisponivel (duble)');
        if (tipoErrado) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
        return k === 'services:announced' ? Object.fromEntries(anunciados) : {};
    },
    async hget(k, f) {
        if (fora) throw new Error('redis indisponivel (duble)');
        if (tipoErrado) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value');
        return k === 'services:announced' && anunciados.has(f) ? anunciados.get(f) : null;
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
    GUI: { app_catalogue: '/application-catalog', profile_chooser: '/profile-manager', profile_creator: '/profile-manager/new', bootstrap_app: '/bootstrap-application' },
    getCurrentUser: () => 'u1',
});

const catalog = require('../src/modules/application-catalog/catalog');
const catalogRouter = require('../src/modules/application-catalog');
const { platformErrorHandler } = require('../src/http-error');

const realError = console.error;
const realLog = console.log;
console.error = console.log = () => undefined;
after(() => { console.error = realError; console.log = realLog; });

// --- builders ----------------------------------------------------------------
const ICON = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const gsidOf = n => `urn:tv30:service:${n}`;
// The record of service n, as aop-cc writes it.
function registro(n, position, { groupedUnder, configuration = 'Broadcast' } = {}) {
    const record = { bsid: 10, serviceId: n, majorChannelNo: 10, minorChannelNo: n, mainAvOverTheAir: true,
        receptionQuality: 80, configuration, position,
        bam: { globalServiceId: gsidOf(n), appVersion: 1, appName: `S${n}`, backgroundColor: '#000000',
            foregroundColor: '#ffffff', appIcon: ICON, bannerIcon: ICON } };
    if (groupedUnder) record.groupedUnder = gsidOf(groupedUnder);
    return [gsidOf(n), JSON.stringify(record)];
}

// --- reading -----------------------------------------------------------------
test('itens na ordem da posicao, nao na do hash; o agrupamento e um item, o representante primeiro', async () => {
    anunciados = new Map([registro(3, 3, { groupedUnder: 2 }), registro(1, 1), registro(2, 2), registro(4, 4)]);
    const itens = await catalog.items();
    assert.deepEqual(itens.map(i => i.gsid), [gsidOf(1), gsidOf(2), gsidOf(4)]);
    assert.equal(itens[0].members, null);
    assert.deepEqual(itens[1].members.map(r => r.serviceId), [2, 3]);
});

test('servico do catalogo: BAM, serviceId, bsid e configuration do registro; fora dele, undefined', async () => {
    anunciados = new Map([registro(1, 1, { configuration: 'Broadband' })]);
    const s = await catalog.service(gsidOf(1));
    assert.deepEqual({ serviceId: s.serviceId, bsid: s.bsid, configuration: s.configuration, appName: s.bam.appName },
        { serviceId: 1, bsid: 10, configuration: 'Broadband', appName: 'S1' });
    assert.equal(await catalog.service('urn:fora'), undefined);
});

test('conjunto da versao anterior (WRONGTYPE) conta como vazio', async () => {
    tipoErrado = true;
    try {
        assert.equal(await catalog.service(gsidOf(1)), undefined);
        assert.deepEqual(await catalog.items(), []);
    } finally { tipoErrado = false; }
});

// --- Application Catalog screen ----------------------------------------------
async function pagina() {
    const app = express();
    app.use('/application-catalog', catalogRouter);
    app.use(platformErrorHandler);
    const server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    try {
        const res = await fetch(`http://127.0.0.1:${server.address().port}/application-catalog`);
        return { status: res.status, body: await res.text() };
    } finally { await new Promise(r => server.close(r)); }
}
const cartoes = html => [...html.matchAll(/selectParam="([^"]*)"/g)].map(m => m[1]);

test('tela do catalogo: os itens em ordem; o agrupamento com a classe grouping e o numero de membros', async () => {
    anunciados = new Map([registro(32, 5, { groupedUnder: 31 }), registro(1, 1), registro(2, 2), registro(3, 3), registro(31, 4)]);
    const r = await pagina();
    assert.equal(r.status, 200);
    assert.deepEqual(cartoes(r.body), [gsidOf(1), gsidOf(2), gsidOf(3), gsidOf(31)]);
    assert.ok(r.body.includes('class="card grouping" data-members="2"'));
    assert.ok(r.body.includes('<span>S1</span>'));
});

test('tela do catalogo: falha do Redis -> 404 {error:200}', async () => {
    fora = true;
    try {
        const r = await pagina();
        assert.equal(r.status, 404);
        assert.equal(JSON.parse(r.body).error, 200);
    } finally { fora = false; }
});

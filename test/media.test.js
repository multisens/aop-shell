// The choice of the media of the Bootstrap Application: the
// initialMediaURL of the launch, an HLS playlist only in the Broadband
// configuration, or the media that aop-cc signals.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const express = require('express');

const realError = console.error;
const logs = [];
console.error = (...a) => { logs.push(a.join(' ')); };
after(() => { console.error = realError; });

// --- double of the core ------------------------------------------------------
// Each choice of the media: ['initial', url], ['signaled'] or ['stop'].
const chosen = [];
let entry;
const coreFile = require.resolve('../src/core');
const fakeCore = {
    GUI: { bootstrap_app: '/bootstrap-application' },
    getCurrentService: () => entry,
    playInitialMedia: (url) => chosen.push(['initial', url]),
    playSignaledMedia: () => chosen.push(['signaled']),
    stopMedia: () => chosen.push(['stop']),
    setVideoSize() {},
    getGraphicsApp: () => null,
};
const m = new Module(coreFile);
m.filename = coreFile;
m.loaded = true;
m.exports = fakeCore;
require.cache[coreFile] = m;
// Redis of the avatar set (../src/modules/profile-manager/avatar.js): no
// image, the default icon.
const redisFile = require.resolve('../src/redis-client');
const mr = new Module(redisFile);
mr.filename = redisFile;
mr.loaded = true;
mr.exports = { async hgetall() { return {}; } };
require.cache[redisFile] = mr;

const bootstrap = require('../src/modules/bootstrap-application/service');

const HLS = 'http://localhost:8082/live/video/master.m3u8';

function reset(configuration = 'Broadband') {
    chosen.length = 0;
    logs.length = 0;
    entry = { serviceContextId: 'urn:s:1001', serviceId: 1001, bsid: 10, configuration, bam: {} };
}

// --- media of the Bootstrap Application ---------------------------------------
test('initialMediaURL: URL HTTP absoluta de MPD ou M3U8; o resto e erro', () => {
    assert.equal(bootstrap.initialMediaParameter(undefined), undefined);
    assert.equal(bootstrap.initialMediaParameter(HLS), HLS);
    assert.equal(bootstrap.initialMediaParameter('https://x.test/a/b.mpd?t=1'), 'https://x.test/a/b.mpd?t=1');
    assert.throws(() => bootstrap.initialMediaParameter([HLS, HLS]), /more than once/);
    assert.throws(() => bootstrap.initialMediaParameter('video/master.m3u8'), /absolute/);
    assert.throws(() => bootstrap.initialMediaParameter('ftp://x.test/a.mpd'), /not HTTP/);
    assert.throws(() => bootstrap.initialMediaParameter('http://x.test/a.mp4'), /neither/);
});

test('sem parametro, a midia sinalizada; com initialMediaURL, ele; no modo info, nada', () => {
    reset('Broadband');
    bootstrap.openBootstrapApp(undefined, undefined);
    bootstrap.openBootstrapApp(undefined, HLS);
    bootstrap.openBootstrapApp('info', HLS);
    assert.deepEqual(chosen, [['signaled'], ['initial', HLS]]);
});

test('HLS no initialMediaURL so na configuracao Broadband: no Broadcast, recusado com log, sem midia', () => {
    reset('Broadcast');
    bootstrap.openBootstrapApp(undefined, HLS);
    assert.deepEqual(chosen, [['stop']]);
    assert.equal(logs.filter((l) => l.includes('HLS refused')).length, 1);
    bootstrap.openBootstrapApp(undefined, 'http://x.test/a.mpd');
    assert.deepEqual(chosen.at(-1), ['initial', 'http://x.test/a.mpd']);
});

test('as rotas de lancamento: /bootstrap-application recusa initialMediaURL fora da forma; /application-catalog/select o repassa', async () => {
    const displayed = [];
    fakeCore.setDisplayGui = (gui) => displayed.push(gui);
    fakeCore.setCurrentService = async () => undefined;
    const catalogFile = require.resolve('../src/modules/application-catalog/catalog');
    const c = new Module(catalogFile);
    c.filename = catalogFile;
    c.loaded = true;
    c.exports = {};
    require.cache[catalogFile] = c;
    const app = express();
    app.use('/bootstrap-application', require('../src/modules/bootstrap-application'));
    app.use('/application-catalog', require('../src/modules/application-catalog'));
    const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        const refused = await fetch(`${base}/bootstrap-application?initialMediaURL=${encodeURIComponent('http://x.test/a.mp4')}`);
        assert.equal(refused.status, 400);
        assert.match(refused.headers.get('content-type'), /^text\/plain/);

        const select = await fetch(`${base}/application-catalog/select?id=urn%3As%3A1001&initialMediaURL=${encodeURIComponent(HLS)}`);
        assert.equal(select.status, 200);
        assert.deepEqual(displayed, [`/bootstrap-application?initialMediaURL=${encodeURIComponent(HLS)}`]);
        await fetch(`${base}/application-catalog/select?id=urn%3As%3A1001`);
        assert.deepEqual(displayed.at(-1), '/bootstrap-application');
        const twice = await fetch(`${base}/application-catalog/select?id=x&initialMediaURL=a&initialMediaURL=b`);
        assert.equal(twice.status, 400);
    } finally {
        await new Promise((r) => server.close(r));
    }
});


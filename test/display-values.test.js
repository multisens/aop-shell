// Values from outside the platform the screens show: SVG only as an image
// data: URL, in the namespace of Table 6, and colors only in their format.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SVG_NS, svgDataUri, svgImageSource, svgProblem, cssHexColor } = require('../src/display-values');

const SAMPLE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 95"><path d="M0 0h10v10z"/></svg>';
const ICON_NO_NS = '<svg viewBox="0 0 180 95"><path d="M0 0h10v10z"/></svg>';
const decode = (uri) => Buffer.from(uri.replace(/^data:image\/svg\+xml;base64,/, ''), 'base64').toString('utf8');

test('svgDataUri: so SVG no namespace do SVG; sem xmlns, ou com outro, recusado (vazio)', () => {
    assert.equal(decode(svgDataUri(SAMPLE_ICON)), SAMPLE_ICON);
    const withNs = `<svg xmlns='${SVG_NS}' viewBox="0 0 1 1"/>`;
    assert.equal(decode(svgDataUri(withNs)), withNs);
    assert.equal(decode(svgDataUri(`  <?xml version="1.0"?><svg xmlns="${SVG_NS}">x</svg> `)),
        `<?xml version="1.0"?><svg xmlns="${SVG_NS}">x</svg>`);
    for (const v of [ICON_NO_NS, '<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1 1"/>',
        '<svg xmlns="http://example.com/x"/>']) {
        assert.equal(svgDataUri(v), '', v);
        assert.match(svgProblem(v), /fora do namespace/, v);
    }
    for (const v of [undefined, null, 42, '', 'http://x/icone.svg', 'javascript:alert(1)', '<svgx>', '<img src=x>']) {
        assert.equal(svgDataUri(v), '', String(v));
        assert.notEqual(svgProblem(v), '', String(v));
    }
});

test('svgImageSource: icone recusado nao e exibido e sai no log com o motivo, uma vez', () => {
    const avisos = [];
    const original = console.log;
    console.log = m => avisos.push(String(m));
    try {
        assert.equal(svgImageSource(ICON_NO_NS, 'appIcon do BAM de urn:teste'), '');
        assert.equal(svgImageSource(ICON_NO_NS, 'appIcon do BAM de urn:teste'), '');
        assert.equal(svgImageSource(undefined, 'appIcon do BAM de urn:outro'), '');
    } finally { console.log = original; }
    assert.equal(avisos.length, 1, avisos.join('\n'));
    assert.match(avisos[0], /SVG recusado.*appIcon do BAM de urn:teste.*fora do namespace/);
    assert.match(svgImageSource(SAMPLE_ICON, 'x'), /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/);
});

test('cssHexColor: so "#" e 6 hexadecimais (8 com alpha); o resto vira o fallback', () => {
    for (const v of ['#00FFFF', '#00ffff', '#282828', '#AbCdEf']) assert.equal(cssHexColor(v, 'P'), v, v);
    const bad = ['#00FFFF80', '#0FF', '00FFFF', '#00FFFG', ' #00FFFF', '#00FFFF ', '#00FFFF;', '#00FFFF\n', 'red',
        'rgb(0,0,0)', '#00FFFF; } body { color: red', 'transparent', '', null, undefined, 42, ['#00FFFF']];
    for (const v of bad) assert.equal(cssHexColor(v, 'P'), 'P', JSON.stringify(v));
    assert.equal(cssHexColor('#07812cff', 'P', { alpha: true }), '#07812cff');
    for (const v of ['#07812cf', '#07812cfff', '#0F0', '#07812cff; } x {']) {
        assert.equal(cssHexColor(v, 'P', { alpha: true }), 'P', JSON.stringify(v));
    }
});

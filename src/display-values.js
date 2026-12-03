// Values from outside the platform (BAM of the broadcaster, avatar set) that
// the screens show: SVG only as an image data: URL, where the browser runs
// no script and loads no external resource (Table 6: "Secure static mode
// SVG image"), and colors only in their format.
const logger = require('./logger');

const SVG_NS = 'http://www.w3.org/2000/svg';
const ABSENT = 'ausente';

// The refusals already logged by svgImageSource, as "<label>|<reason>".
const refusalsLogged = new Set();

// Table 6: appIcon and bannerIcon are xs:any
// namespace="http://www.w3.org/2000/svg". An SVG without this xmlns is
// refused, not fixed. Returns the reason of the refusal ('' = accepted).
function svgProblem(svg) {
    if (typeof svg !== 'string' || svg.trim() === '') {
        return ABSENT;
    }
    const root = /<svg(?=[\s/>])[^>]*>/.exec(svg);
    if (!root) {
        return 'sem elemento <svg>';
    }
    if (!/\sxmlns\s*=\s*(["'])http:\/\/www\.w3\.org\/2000\/svg\1/.test(root[0])) {
        return `elemento <svg> fora do namespace ${SVG_NS} (xmlns ausente ou outro)`;
    }
    return '';
}

// Text with SVG to an image data: URL; '' if refused (svgProblem).
function svgDataUri(svg) {
    if (svgProblem(svg) !== '') {
        return '';
    }
    return `data:image/svg+xml;base64,${Buffer.from(svg.trim(), 'utf8').toString('base64')}`;
}

// The data: URL of the SVG, or '' if refused; a refusal is logged with the
// reason, once per label and reason.
function svgImageSource(svg, label) {
    const problem = svgProblem(svg);
    if (problem !== '' && problem !== ABSENT && !refusalsLogged.has(`${label}|${problem}`)) {
        refusalsLogged.add(`${label}|${problem}`);
        logger.info(`[aop] AVISO SVG recusado, nao exibido (${label}): ${problem}`);
    }
    return svgDataUri(svg);
}

// A color the screen applies: only #RRGGBB passes, or also #RRGGBBAA with
// alpha: true; anything else becomes the fallback.
function cssHexColor(value, fallback, { alpha = false } = {}) {
    const re = alpha ? /^#[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?$/ : /^#[0-9A-Fa-f]{6}$/;
    return typeof value === 'string' && re.test(value) ? value : fallback;
}

module.exports = { SVG_NS, svgProblem, svgDataUri, svgImageSource, cssHexColor };

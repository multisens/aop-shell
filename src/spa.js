// The single-page application of the shell, built in dist/ (vite.config.mjs):
// its assets and the document of each of its pages.
const path = require('path');

const SPA_DIR = path.join(__dirname, '..', 'dist');
const SPA_DOCUMENT = path.join(SPA_DIR, 'index.html');

// The document of the application, for the route of one of its pages.
function sendPage(req, res) {
    res.sendFile(SPA_DOCUMENT);
}

module.exports = { SPA_DIR, sendPage };

const express = require('express');
const core = require('../../core');
const logger = require('../../logger');
const spa = require('../../spa');
const SCREENS = require('../../screens.json');

// Key codes of the keydown route.
const KEY_ESCAPE = '27';
const KEY_CONTEXT_MENU = '93';
const KEY_PAGE_UP = '33';
const KEY_PAGE_DOWN = '34';
const KEY_HOME = '36';

const router = express.Router();

// The page of the TV, from the single-page application; it connects MQTT on
// its own origin, on /mqtt (../../mqtt-ws.js).
router.get(SCREENS.tvPage, spa.sendPage);

router.get('/ready', (req, res) => {
    core.setDisplayGui(core.GUI.profile_chooser);
    res.status(200).send();
});

router.get('/keydown/:keyCode', (req, res) => {
    switch (req.params.keyCode) {
        case KEY_ESCAPE:
            if (!core.closeComponentScreen()) {
                core.openServiceInfo();
            }
            break;
        case KEY_CONTEXT_MENU:
        case KEY_HOME:
            core.openServiceInfo();
            break;
        case KEY_PAGE_UP:
            logger.info('[keys] channel +');
            break;
        case KEY_PAGE_DOWN:
            logger.info('[keys] channel -');
            break;
        default:
            break;
    }
    res.status(200).send();
});

module.exports = router;

// aop-bootstrap-application (ABNT NBR 25608, 8.4): the routes of its screen.
const express = require('express');
const core = require('../../core');
const service = require('./service');

// The screens the Bootstrap Application closes itself to open.
const CLOSE_TO = {
    'profile-manager': core.GUI.profile_chooser,
    'application-catalog': core.GUI.app_catalogue,
};

const router = express.Router();

// The screen of the information of the current service: the video in its
// area and the data of the BAM.
router.post('/open', (req, res) => {
    service.showInformation();
    res.json(service.bootstrapAppData());
});

router.post('/close', async (req, res) => {
    const screen = CLOSE_TO[req.body && req.body.screen];
    if (screen === undefined) {
        res.status(400).json({ error: 'screen deve ser profile-manager ou application-catalog' });
        return;
    }
    await service.closeBootstrapApp(screen);
    res.json({});
});

router.post('/fullscreen', (req, res) => {
    service.fullscreen();
    res.json({});
});

module.exports = {
    router,
    launch: service.launch,
    initialMediaParameter: service.initialMediaParameter,
};

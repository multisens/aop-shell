// The EPG and ECG screens (ABNT NBR 25608, 8.5 and 8.6), empty until there
// are Service Guide metadata: the routes that open them and go back.
const express = require('express');
const core = require('../../core');

const GUIDES = { epg: core.GUI.epg, ecg: core.GUI.ecg };

const router = express.Router();

router.post('/open', (req, res) => {
    const screen = GUIDES[req.body && req.body.guide];
    if (screen === undefined) {
        res.status(400).json({ error: 'guide deve ser epg ou ecg' });
        return;
    }
    core.setDisplayGui(screen);
    res.json({});
});

// Back: the screen before the guide.
router.post('/back', (req, res) => {
    core.showPreviousScreen();
    res.json({});
});

module.exports = router;

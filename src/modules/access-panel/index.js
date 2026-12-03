// aop-access-panel (ABNT NBR 25608, 8.9): the routes of the menu of the
// history of authorizations (C.4.2.2). Only a validation error answers 400
// {error: message}; a storage failure is thrown and becomes 404 {error:200}
// (platformErrorHandler).
const express = require('express');
const core = require('../../core');
const service = require('./service');

const OPERATIONS = { block: service.block, unblock: service.unblock, remove: service.remove };

const router = express.Router();

router.get('/clients', async (req, res) => {
    res.json(await service.entries());
});

router.post('/open', (req, res) => {
    core.setDisplayGui(core.GUI.access_panel);
    res.json({});
});

// Back: the screen before the menu.
router.post('/back', (req, res) => {
    core.showPreviousScreen();
    res.json({});
});

for (const [name, operation] of Object.entries(OPERATIONS)) {
    router.post(`/${name}`, async (req, res) => {
        const clientId = req.body && req.body.clientId;
        if (typeof clientId !== 'string' || clientId === '') {
            res.status(400).json({ error: 'clientId ausente' });
            return;
        }
        try {
            await operation(clientId);
        } catch (err) {
            if (err instanceof service.ValidationError) {
                res.status(400).json({ error: err.message });
                return;
            }
            throw err;
        }
        res.json({});
    });
}

module.exports = router;

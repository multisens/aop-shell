// aop-application-catalog (ABNT NBR 25608, 8.2): the routes of its screen.
// The catalog is computed by aop-cc; here it is only read.
const express = require('express');
const core = require('../../core');
const logger = require('../../logger');
const bootstrapApplication = require('../bootstrap-application');
const catalog = require('./catalog');
const { svgImageSource } = require('../../display-values');

const router = express.Router();

// The items in order, { serviceContextId, appName, appIcon, members }, the
// icon as a data: URL and members the services of a grouping, or null.
router.get('/items', async (req, res) => {
    const items = await catalog.items();
    res.json(items.map((item) => ({
        ...serviceView(item.record),
        members: item.members === null ? null : item.members.map(serviceView),
    })));
});

router.post('/open', (req, res) => {
    core.setDisplayGui(core.GUI.app_catalogue);
    res.json({});
});

// The chosen service becomes the current one, and its Bootstrap Application
// is launched and opens; initialMediaURL, if given, is the media it plays
// (BpAFR-11). An id or an initialMediaURL out of their form: 400, and
// nothing changes.
router.post('/select', async (req, res) => {
    const body = req.body || {};
    let initialMediaURL;
    try {
        initialMediaURL = bootstrapApplication.initialMediaParameter(body.initialMediaURL);
    } catch (err) {
        logger.error(`[catalog] ${err.message}`);
        res.status(400).json({ error: err.message });
        return;
    }
    if (typeof body.id !== 'string' || body.id === '') {
        res.status(400).json({ error: 'id ausente' });
        return;
    }
    await core.setCurrentService(body.id);
    bootstrapApplication.launch(initialMediaURL);
    core.setDisplayGui(core.GUI.bootstrap_app);
    res.json({});
});

function serviceView(record) {
    const bam = record.bam;
    return {
        serviceContextId: bam.globalServiceId,
        appName: bam.appName,
        appIcon: svgImageSource(bam.appIcon, `appIcon do BAM de ${bam.globalServiceId}`),
    };
}

module.exports = router;

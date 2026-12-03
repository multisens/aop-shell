// aop-profile-manager (ABNT NBR 25608, 8.7): the routes of its screens, the
// choice, the creation and the removal of profiles. Only a validation error
// answers 400 {error: message}; a storage failure is thrown and becomes 404
// {error:200} (platformErrorHandler).
const express = require('express');
const core = require('../../core');
const service = require('./service');
const { avatarList, avatarImage } = require('./avatar');

const router = express.Router();

// The registered profiles, { id, nickname, avatar }, the avatar as a data:
// URL.
router.get('/profiles', async (req, res) => {
    const registered = await service.listProfiles();
    res.json(await Promise.all(registered.map(profileView)));
});

// The current profile, for the screens that show it; without one, an empty
// nickname.
router.get('/current', async (req, res) => {
    res.json(await profileView(await service.profileOf(core.getCurrentUser())));
});

// The avatar set, { name, label, image }.
router.get('/avatars', async (req, res) => {
    res.json(await avatarList());
});

// The profile chooser, without a current service.
router.post('/open', async (req, res) => {
    await core.showProfileManager();
    res.json({});
});

router.post('/new', (req, res) => {
    core.setDisplayGui(core.GUI.profile_creator);
    res.json({});
});

// The chosen profile becomes the current one (lastAccess written), and the
// Application Catalog follows.
router.post('/select', async (req, res) => {
    const id = String((req.body && req.body.id) || '');
    if (id === '') {
        res.status(400).json({ error: 'id ausente' });
        return;
    }
    await core.setCurrentUser(id);
    core.setDisplayGui(core.GUI.app_catalogue);
    res.json({});
});

router.post('/create', async (req, res) => {
    let result;
    try {
        result = await service.createProfile(req.body || {});
    } catch (err) {
        if (err instanceof service.ValidationError) {
            res.status(400).json({ error: err.message });
            return;
        }
        throw err;
    }
    res.status(201).json(result);
});

router.post('/remove', async (req, res) => {
    const id = String((req.body && req.body.id) || '');
    try {
        await service.removeProfile(id);
    } catch (err) {
        if (err instanceof service.ValidationError) {
            res.status(400).json({ error: err.message });
            return;
        }
        throw err;
    }
    await core.profileRemoved(id);
    res.status(200).json({ id });
});

async function profileView(profile) {
    const nickname = profile.id === '' ? '' : profile.name;
    return { id: profile.id, nickname, avatar: await avatarImage(profile.avatar) };
}

module.exports = router;

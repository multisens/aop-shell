// The history of authorizations of aop-access-panel (ABNT NBR 25608,
// C.4.2.2), on the authorization state tv3ws keeps in storage: the entries,
// and blocking, unblocking and removing one. The client that loses its
// authorization is announced after the write.
const core = require('../../core');
const redis = require('../../redis-client');
const redisFunctions = require('../../redis-functions');

const AUTHORIZED_KEY = 'clients:authorized';
const BLOCKED_KEY = 'clients:blocked';
const NAMES_KEY = 'clients:display-name';
const CLIENT_KEY_PREFIX = 'client:';

// Error of the request (400 with the message).
class ValidationError extends Error {}

// The entries, { clientId, displayName, authorized, everAuthorized },
// ordered by name; everAuthorized false is the client refused at the first
// request, which can only be removed. A Redis failure rejects.
async function entries() {
    const [authorized, blocked, names] = await Promise.all([
        redis.smembers(AUTHORIZED_KEY),
        redis.smembers(BLOCKED_KEY),
        redis.hgetall(NAMES_KEY),
    ]);
    const list = [];
    for (const clientId of authorized) {
        list.push(entryOf(clientId, names, true, true));
    }
    for (const clientId of blocked) {
        const everAuthorized = (await redis.exists(CLIENT_KEY_PREFIX + clientId)) === 1;
        list.push(entryOf(clientId, names, false, everAuthorized));
    }
    list.sort((one, other) => one.displayName.localeCompare(other.displayName));
    return list;
}

// Only an authorized client is blocked; any token of it stops working.
async function block(clientId) {
    if ((await redis.sismember(AUTHORIZED_KEY, clientId)) !== 1) {
        throw new ValidationError('Este cliente não está autorizado.');
    }
    await redisFunctions.clientBlock(clientId);
    core.announceClientBlocked(clientId);
}

// The client gets its authorization back, with its clientid and refresh
// token; one never authorized cannot be unblocked.
async function unblock(clientId) {
    if ((await redisFunctions.clientUnblock(clientId)) !== 1) {
        throw new ValidationError('Este cliente nunca foi autorizado: só a entrada pode ser apagada.');
    }
}

// The entry leaves the history; the client has to ask for authorization
// again. An authorized one loses it, which is announced.
async function remove(clientId) {
    const wasAuthorized = (await redis.sismember(AUTHORIZED_KEY, clientId)) === 1;
    await redisFunctions.clientRemove(clientId);
    if (wasAuthorized) {
        core.announceClientBlocked(clientId);
    }
}

function entryOf(clientId, names, authorized, everAuthorized) {
    return { clientId, displayName: names[clientId] || clientId, authorized, everAuthorized };
}

module.exports = { entries, block, unblock, remove, ValidationError };

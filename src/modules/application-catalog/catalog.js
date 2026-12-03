// Reading of the Application Catalog, which aop-cc computes and writes in
// services:announced (Redis): one record per Bootstrap Application, with
// its position in the order of presentation and, in a grouping shown as one
// item, the globalServiceId of its representative.
const redis = require('../../redis-client');

const SERVICES_KEY = 'services:announced';
const WRONG_TYPE = /^WRONGTYPE/;

// The items of the Application Catalog, in order: { gsid, record, members },
// members being the records of the grouping, the representative first, or
// null for a single Bootstrap Application. A Redis failure rejects.
async function items() {
    const records = await stored();
    const members = new Map();
    for (const [gsid, record] of records) {
        if (record.groupedUnder !== undefined) {
            continue;
        }
        members.set(gsid, [record]);
    }
    for (const record of records.values()) {
        if (record.groupedUnder !== undefined && members.has(record.groupedUnder)) {
            members.get(record.groupedUnder).push(record);
        }
    }
    const list = [];
    for (const [gsid, grouped] of members) {
        const record = records.get(gsid);
        const isGrouping = grouped.length > 1;
        list.push({ gsid, record, members: isGrouping ? grouped : null });
    }
    return list;
}

// { serviceContextId, bam, serviceId, bsid, configuration } of a listed
// service, or undefined; a Redis failure rejects. A key of another type
// counts as empty.
async function service(gsid) {
    let value;
    try {
        value = await redis.hget(SERVICES_KEY, gsid);
    } catch (err) {
        if (WRONG_TYPE.test(err.message)) {
            return undefined;
        }
        throw err;
    }
    if (value === null || value === undefined) {
        return undefined;
    }
    const record = JSON.parse(value);
    return {
        serviceContextId: gsid,
        bam: record.bam,
        serviceId: record.serviceId,
        bsid: record.bsid,
        configuration: record.configuration,
    };
}

// The stored catalog, a Map globalServiceId -> record in the order of the
// position. A key of another type counts as empty.
async function stored() {
    let hash;
    try {
        hash = await redis.hgetall(SERVICES_KEY);
    } catch (err) {
        if (WRONG_TYPE.test(err.message)) {
            return new Map();
        }
        throw err;
    }
    const entries = Object.entries(hash || {}).map(([gsid, value]) => [gsid, JSON.parse(value)]);
    entries.sort(([, one], [, other]) => one.position - other.position);
    return new Map(entries);
}

module.exports = { SERVICES_KEY, items, service };

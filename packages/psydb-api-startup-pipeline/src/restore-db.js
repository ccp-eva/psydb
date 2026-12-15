'use strict';
var restore = require('@cdxoo/mongodb-restore');

var log = require('./log');
var listUserCollections = require('./list-user-collections');

// restores a dump created by dump-db; collections that do not exist
// in the dump (e.g. created by a failed migration) are dropped
var restoreDB = async (context) => {
    var { client, db, dumpDbPath } = context;
    if (!dumpDbPath) {
        throw new Error('no dump to restore from');
    }

    log.info('restoring database from', dumpDbPath, '...');

    // NOTE: dropping everything first so collection options and
    // indexes are recreated from the dumped metadata; restore skips
    // the metadata of collections that already exist
    for (var { name } of await listUserCollections(db)) {
        await db.collection(name).drop();
    }

    await restore.database({
        con: client,
        database: db.databaseName,
        from: dumpDbPath,
        restoreMetadata: true,
        // NOTE: keep number types (Int32/Double/Long) as they were
        promoteValues: false,
        // NOTE: everything was dropped above, so an existing
        // collection means something is off
        onCollectionExists: 'throw',
    });

    log.info('... restore done');
}

module.exports = restoreDB;

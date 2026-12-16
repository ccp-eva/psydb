'use strict';
var fspath = require('path');
var os = require('os');
var dump = require('@cdxoo/mongodb-dump');

var log = require('./log');
var listUserCollections = require('./list-user-collections');

// NOTE: writes the same layout as mongodump, i.e.
//   <dumpPath>/<dbName>/<collection>.bson
//   <dumpPath>/<dbName>/<collection>.metadata.json
// so it can also be restored manually via
//   mongorestore --drop --nsInclude='<dbName>.*' <dumpPath>
var dumpDB = async (context) => {
    var { client, db, config } = context;

    var timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    var baseDir = (config.startup && config.startup.dumpDir) || os.tmpdir();
    var dumpPath = fspath.join(baseDir, `psydb-migration__${timestamp}`);
    var dbPath = fspath.join(dumpPath, db.databaseName);

    // NOTE: only user collections; views and system.* would otherwise
    // be dumped as well and could not be restored by restore-db
    // NOTE: sessions are excluded, since restoring
    // them would bring back ones that were ended in the meantime
    var collections = (
        (await listUserCollections(db))
        .map(it => it.name)
        .filter(it => it !== 'personnelSession')
    );

    log.info(
        `dumping ${collections.length} collections to`, dumpPath, '...'
    );

    var counts = {};
    await dump.database({
        con: client,
        database: db.databaseName,
        collections,
        output: 'fs-dir',
        to: dumpPath,
        transform: ({ collection, doc }) => {
            counts[collection] = (counts[collection] || 0) + 1;
            return doc;
        },
    });

    for (var name of collections) {
        log.info(`  ${name}: ${counts[name] || 0} documents`);
    }

    context.dumpPath = dumpPath;
    context.dumpDbPath = dbPath;
    log.info('... dump done');
}

module.exports = dumpDB;

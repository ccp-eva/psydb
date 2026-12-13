'use strict';
var fs = require('fs');
var fspath = require('path');
var os = require('os');
var { once } = require('events');
var { BSON } = require('mongodb');

var log = require('./log');
var listUserCollections = require('./list-user-collections');

// NOTE: writes the same layout as mongodump, i.e.
//   <dumpPath>/<dbName>/<collection>.bson
//   <dumpPath>/<dbName>/<collection>.metadata.json
// so it can also be restored manually via
//   mongorestore --drop --nsInclude='<dbName>.*' <dumpPath>
var dumpDB = async (context) => {
    var { db, config } = context;

    var timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    var baseDir = (config.startup && config.startup.dumpDir) || os.tmpdir();
    var dumpPath = fspath.join(baseDir, `psydb-migration__${timestamp}`);
    var dbPath = fspath.join(dumpPath, db.databaseName);
    fs.mkdirSync(dbPath, { recursive: true });

    log.info('dumping database to', dumpPath, '...');

    var collections = await listUserCollections(db);
    for (var { name, options, info } of collections) {
        var collection = db.collection(name);

        var count = await writeBsonFile({
            path: fspath.join(dbPath, `${name}.bson`),
            cursor: collection.find({}, { promoteBuffers: false }),
        });

        var metadata = {
            collectionName: name,
            type: 'collection',
            options: options || {},
            indexes: await collection.indexes(),
            ...(info && info.uuid && { uuid: info.uuid.toString('hex') }),
        };
        fs.writeFileSync(
            fspath.join(dbPath, `${name}.metadata.json`),
            BSON.EJSON.stringify(metadata, null, 2, { relaxed: false })
        );

        log.info(`  ${name}: ${count} documents`);
    }

    context.dumpPath = dumpPath;
    context.dumpDbPath = dbPath;
    log.info('... dump done');
}

var writeBsonFile = async ({ path, cursor }) => {
    var stream = fs.createWriteStream(path);
    var count = 0;
    try {
        for await (var doc of cursor) {
            if (!stream.write(BSON.serialize(doc))) {
                await once(stream, 'drain');
            }
            count += 1;
        }
    }
    finally {
        stream.end();
        await once(stream, 'finish');
    }
    return count;
}

module.exports = dumpDB;

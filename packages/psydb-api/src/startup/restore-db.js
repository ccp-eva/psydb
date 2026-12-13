'use strict';
var fs = require('fs');
var fspath = require('path');
var { BSON } = require('mongodb');

var log = require('./log');
var listUserCollections = require('./list-user-collections');

var BATCH_SIZE = 1000;

// restores a dump created by dump-db; collections that do not exist
// in the dump (e.g. created by a failed migration) are dropped
var restoreDB = async (context) => {
    var { db, dumpDbPath } = context;
    if (!dumpDbPath) {
        throw new Error('no dump to restore from');
    }

    log.info('restoring database from', dumpDbPath, '...');

    for (var { name } of await listUserCollections(db)) {
        await db.collection(name).drop();
    }

    var metadataFiles = (
        fs.readdirSync(dumpDbPath)
        .filter(it => it.endsWith('.metadata.json'))
    );
    for (var file of metadataFiles) {
        var metadata = BSON.EJSON.parse(
            fs.readFileSync(fspath.join(dumpDbPath, file), 'utf8'),
            { relaxed: false }
        );
        var { collectionName: name, options, indexes } = metadata;

        await db.createCollection(name, options);
        var collection = db.collection(name);

        var count = 0;
        var batch = [];
        for await (var doc of readBsonFile(
            fspath.join(dumpDbPath, `${name}.bson`)
        )) {
            batch.push(doc);
            if (batch.length >= BATCH_SIZE) {
                await collection.insertMany(batch, { ordered: true });
                count += batch.length;
                batch = [];
            }
        }
        if (batch.length > 0) {
            await collection.insertMany(batch, { ordered: true });
            count += batch.length;
        }

        var indexSpecs = (
            indexes
            .filter(it => it.name !== '_id_')
            .map(({ ns, ...spec }) => spec)
        );
        if (indexSpecs.length > 0) {
            await db.command({ createIndexes: name, indexes: indexSpecs });
        }

        log.info(
            `  ${name}: ${count} documents, ${indexSpecs.length} indexes`
        );
    }

    log.info('... restore done');
}

// reads a file of concatenated bson documents (mongodump format)
async function* readBsonFile (path) {
    var buffer = Buffer.alloc(0);
    for await (var chunk of fs.createReadStream(path)) {
        buffer = buffer.length ? Buffer.concat([ buffer, chunk ]) : chunk;
        var offset = 0;
        while (buffer.length - offset >= 4) {
            var size = buffer.readInt32LE(offset);
            if (buffer.length - offset < size) {
                break;
            }
            yield BSON.deserialize(
                buffer.subarray(offset, offset + size),
                { promoteBuffers: false }
            );
            offset += size;
        }
        buffer = buffer.subarray(offset);
    }
    if (buffer.length > 0) {
        throw new Error(`truncated bson file ${path}`);
    }
}

restoreDB.readBsonFile = readBsonFile;
module.exports = restoreDB;

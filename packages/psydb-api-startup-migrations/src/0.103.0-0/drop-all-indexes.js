'use strict';
// Drops every index except _id_ in every collection.
//
// Indexes used to be created on demand by the endpoints/handlers
// (ensureIndex() with mongodb driver 3.6, then "v4_*" names with
// driver 4); now all of them are defined in
// @mpieva/psydb-api-mongo-indexes and the startup pipeline creates them
// right after the migrations via createMissingIndexes(), so this just
// clears the old ones, whatever their names and definitions were.
//
// NOTE: runs before the api listens, so nothing queries in between

var log = (...args) => console.log('[psydb migration drop indexes]', ...args);

var dropAllIndexes = async ({ db }) => {
    var collections = await (
        db.listCollections({ type: 'collection' }, { nameOnly: true })
        .toArray()
    );
    collections.sort((a, b) => a.name.localeCompare(b.name));

    var total = 0;
    for (var { name } of collections) {
        if (name.startsWith('system.')) {
            continue;
        }

        var collection = db.collection(name);
        var dropped = (
            (await collection.indexes())
            .map(it => it.name)
            .filter(it => it !== '_id_')
        );
        if (dropped.length < 1) {
            continue;
        }

        // NOTE: dropIndexes() keeps _id_
        await collection.dropIndexes();

        log(`${name}: ${dropped.join(', ')}`);
        total += dropped.length;
    }

    log(`dropped ${total} indexes`);
}

dropAllIndexes.migrationName = 'drop-all-indexes';
module.exports = dropAllIndexes;

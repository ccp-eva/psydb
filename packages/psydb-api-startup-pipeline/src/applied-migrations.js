'use strict';
var semver = require('semver');
var log = require('./log');

var MIGRATIONS_COLLECTION = '__psydb_migrations';

// loads the ids of the applied migrations into context.appliedMigrations
//
// NOTE: before migrations were tracked by name only the version was
// stored, so when the collection doesnt exist yet every registered
// migration up to the stored version is recorded as applied
// ("backfilled") as it ran under the old scheme
var loadAppliedMigrations = async (context) => {
    var { db, storedVersion, registeredMigrations } = context;

    var exists = (
        await db.listCollections(
            { name: MIGRATIONS_COLLECTION }, { nameOnly: true }
        ).toArray()
    ).length > 0;

    if (!exists) {
        // NOTE: created explicitly so the backfill only happens once,
        // even when there was nothing to backfill
        await db.createCollection(MIGRATIONS_COLLECTION);

        var backfilled = registeredMigrations.filter(it => (
            semver.lte(it.version, storedVersion)
        ));
        if (backfilled.length > 0) {
            var now = new Date();
            await db.collection(MIGRATIONS_COLLECTION).insertMany(
                backfilled.map(it => ({
                    _id: it.id,
                    version: it.version,
                    name: it.name,
                    appliedAt: now,
                    isBackfilled: true,
                }))
            );
        }
        log.info(
            `created ${MIGRATIONS_COLLECTION}; recorded`
            + ` ${backfilled.length} migrations up to ${storedVersion}`
            + ' as applied'
        );
    }

    var records = await (
        db.collection(MIGRATIONS_COLLECTION).find({}).toArray()
    );
    context.appliedMigrations = new Map(records.map(it => [ it._id, it ]));
}

var markMigrationApplied = async (bag) => {
    var { db, migration, dumpPath } = bag;
    var { id, version, name } = migration;

    await db.collection(MIGRATIONS_COLLECTION).insertOne({
        _id: id,
        version,
        name,
        appliedAt: new Date(),
        // NOTE: the database as it was before this migration ran;
        // used by "migrate --redo"
        dumpPath,
    });
}

module.exports = {
    MIGRATIONS_COLLECTION,
    loadAppliedMigrations,
    markMigrationApplied,
};

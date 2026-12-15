'use strict';
var { MongoClient } = require('mongodb');

var log = require('./log');
var checkEmptyDB = require('./check-empty-db');
var comparePsyDBVersion = require('./compare-psydb-version');
var maybeScheduleMigrationScripts = require('./maybe-schedule-migration-scripts');
var dumpDB = require('./dump-db');
var restoreDB = require('./restore-db');
var runScheduledMigrationScripts = require('./run-scheduled-migration-scripts');
var storeRepoVersion = require('./store-repo-version');
var createMissingIndexes = require('./create-missing-indexes');

// NOTE: uses its own client instead of @mpieva/psydb-mongo-adapter
// since the adapter has a global connector that the api uses later on
// and closing it here would close that one as well
var runStartupPipeline = async (bag) => {
    // NOTE: migrations come from @mpieva/psydb-api-startup-migrations
    // (passed in by the api) so this package stays generic and can be
    // tested with other registries
    var { config, migrations, createMissingIndexes: create } = bag;
    if (!config || !config.db) {
        throw new Error('missing "config.db"');
    }
    if (!migrations || typeof migrations !== 'object') {
        throw new Error('missing "migrations" registry');
    }
    // NOTE: from @mpieva/psydb-api-mongo-indexes, called with ({ db, log })
    if (typeof create !== 'function') {
        throw new Error('missing "createMissingIndexes" function');
    }

    var { url, dbName, ...extraOptions } = config.db;
    var client = await MongoClient.connect(url, extraOptions);
    var db = client.db(dbName);

    var context = {
        config, client, db, migrations,
        createMissingIndexes: create,
    };

    try {
        await checkEmptyDB(context);
        await comparePsyDBVersion(context);
        await maybeScheduleMigrationScripts(context);

        if (context.scheduledMigrationScripts) {
            await dumpDB(context);
            try {
                await runScheduledMigrationScripts(context);
            }
            catch (error) {
                log.error(
                    'migration failed; restoring database from',
                    context.dumpPath
                );
                await restoreDB(context);
                throw error;
            }
        }

        await storeRepoVersion(context);
        await createMissingIndexes(context);
    }
    finally {
        await client.close();
        // NOTE: dump is kept on purpose so it can be inspected/restored
        // manually; it is not removed after a successful migration
    }

    return context;
}

module.exports = runStartupPipeline;

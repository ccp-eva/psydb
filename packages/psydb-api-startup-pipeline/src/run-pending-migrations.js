'use strict';
var log = require('./log');
var dumpDB = require('./dump-db');
var restoreDB = require('./restore-db');
var { markMigrationApplied } = require('./applied-migrations');

// dumps the database, then runs context.pendingMigrations one after
// the other; when one fails the database is restored from the dump
// (which also reverts the applied-migration records) and the error
// is rethrown
//
// migration scripts are async functions that receive the context,
// i.e. ({ db, client, config, ... }) => {}
var runPendingMigrations = async (context) => {
    var { db, pendingMigrations } = context;

    await dumpDB(context);

    try {
        for (var migration of pendingMigrations) {
            var { id, script } = migration;
            log.info(`running migration ${id} ...`);
            try {
                await script(context);
            }
            catch (error) {
                error.message = `migration ${id} failed: ${error.message}`;
                throw error;
            }
            await markMigrationApplied({
                db, migration, dumpPath: context.dumpPath
            });
            log.info(`... done ${id}`);
        }
    }
    catch (error) {
        log.error(
            'migration failed; restoring database from', context.dumpPath
        );
        await restoreDB(context);
        throw error;
    }
}

module.exports = runPendingMigrations;

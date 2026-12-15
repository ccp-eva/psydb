'use strict';
var fs = require('fs');
var fspath = require('path');
var semver = require('semver');
var { MongoClient } = require('mongodb');

var log = require('./log');
var getStartupMode = require('./startup-mode');
var checkEmptyDB = require('./check-empty-db');
var comparePsyDBVersion = require('./compare-psydb-version');
var listRegisteredMigrations = require('./migration-registry');
var { loadAppliedMigrations } = require('./applied-migrations');
var runPendingMigrations = require('./run-pending-migrations');
var restoreDB = require('./restore-db');
var storeRepoVersion = require('./store-repo-version');
var createMissingIndexes = require('./create-missing-indexes');

// NOTE: uses its own client instead of @mpieva/psydb-mongo-adapter
// since the adapter has a global connector that the api uses later on
// and closing it here would close that one as well
var withContext = async (bag, fn) => {
    // NOTE: migrations come from @mpieva/psydb-api-startup-migrations
    // and createMissingIndexes from @mpieva/psydb-api-mongo-indexes
    // (passed in by the api) so this package stays generic
    var { config, migrations, createMissingIndexes: create } = bag;
    if (!config || !config.db) {
        throw new Error('missing "config.db"');
    }
    if (!migrations || typeof migrations !== 'object') {
        throw new Error('missing "migrations" registry');
    }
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
        await fn(context);
    }
    finally {
        await client.close();
        // NOTE: dumps are kept on purpose so they can be inspected or
        // restored manually (and are used by "migrate --redo")
    }
    return context;
}

var prepare = async (context) => {
    await checkEmptyDB(context);
    await comparePsyDBVersion(context);
    context.registeredMigrations = (
        listRegisteredMigrations(context.migrations)
    );
    await loadAppliedMigrations(context);
}

var getUnapplied = (context) => (
    context.registeredMigrations.filter(it => (
        !context.appliedMigrations.has(it.id)
    ))
);

var logMigrations = (logfn, title, migrations) => {
    logfn(title);
    for (var it of migrations) {
        logfn(`  ${it.id}`);
    }
}

// runs on api startup; see startup-mode.js for the difference between
// production and development mode
var runStartupPipeline = (bag) => withContext(bag, async (context) => {
    var mode = context.mode = getStartupMode(context.config);
    log.info(`startup mode: ${mode}`);

    await prepare(context);

    if (mode === 'production') {
        context.pendingMigrations = getUnapplied(context).filter(it => (
            semver.lte(it.version, context.repoVersion)
        ));
        if (context.pendingMigrations.length > 0) {
            logMigrations(
                log.info, 'pending migrations:', context.pendingMigrations
            );
            await runPendingMigrations(context);
        }
        else {
            log.info('no pending migrations');
        }
        await storeRepoVersion(context);
    }
    else {
        var unapplied = getUnapplied(context);
        if (unapplied.length > 0) {
            logMigrations(
                log.warn,
                'pending migrations (not run in development mode;'
                + ' run them via "npm run migrate" in packages/psydb-api):',
                unapplied
            );
        }
        else {
            log.info('no pending migrations');
        }
    }

    await createMissingIndexes(context);
});

// development tool, see psydb-api/src/migrate.js
//   { list: true }   prints all migrations and whether they were applied
//   { redo: '<id>' } restores the dump taken right before <id> ran
//                    (undoing it, every migration after it and every
//                    other change since), then runs everything pending
//   {}               runs every migration that wasnt applied yet,
//                    regardless of the psydb version
// the database version is not touched
var runMigrateCommand = (bag) => withContext(bag, async (context) => {
    var { list, redo } = bag;
    context.mode = 'development';

    await prepare(context);

    if (list) {
        printMigrationStatus(context);
        return;
    }

    if (redo) {
        var record = context.appliedMigrations.get(redo);
        if (!record) {
            throw new Error(`migration "${redo}" was not applied`);
        }
        if (!record.dumpPath) {
            throw new Error(
                `migration "${redo}" has no dump to restore from`
                + ' (it was recorded as applied by the backfill)'
            );
        }
        var dumpDbPath = fspath.join(
            record.dumpPath, context.db.databaseName
        );
        if (!fs.existsSync(dumpDbPath)) {
            throw new Error(`dump ${dumpDbPath} doesnt exist anymore`);
        }

        log.warn(
            `restoring the database as it was before ${redo} ran;`
            + ' every change since then is lost'
        );
        context.dumpDbPath = dumpDbPath;
        await restoreDB(context);
        await loadAppliedMigrations(context);
    }

    context.pendingMigrations = getUnapplied(context);
    if (context.pendingMigrations.length > 0) {
        logMigrations(
            log.info, 'pending migrations:', context.pendingMigrations
        );
        await runPendingMigrations(context);
    }
    else {
        log.info('no pending migrations');
    }

    await createMissingIndexes(context);
});

var printMigrationStatus = (context) => {
    var {
        db, registeredMigrations, appliedMigrations, storedVersion
    } = context;

    log.info(`database "${db.databaseName}", version ${storedVersion}`);
    for (var it of registeredMigrations) {
        var record = appliedMigrations.get(it.id);
        log.info(
            record
            ? `  applied  ${it.id} (${
                record.isBackfilled
                ? 'backfilled'
                : record.appliedAt.toISOString()
            })`
            : `  pending  ${it.id}`
        );
    }
    var registeredIds = new Set(registeredMigrations.map(it => it.id));
    for (var id of appliedMigrations.keys()) {
        if (!registeredIds.has(id)) {
            log.info(`  applied  ${id} (not registered anymore)`);
        }
    }
}

module.exports = runStartupPipeline;
module.exports.runMigrateCommand = runMigrateCommand;

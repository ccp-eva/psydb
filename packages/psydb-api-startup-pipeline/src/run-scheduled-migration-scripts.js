'use strict';
var log = require('./log');
var { VERSION_COLLECTION } = require('./compare-psydb-version');
var { getScriptName } = require('./maybe-schedule-migration-scripts');

// migration scripts are async functions that receive the context,
// i.e. ({ db, client, config, ... }) => {}
var runScheduledMigrationScripts = async (context) => {
    var {
        db, scheduledMigrationScripts, storedVersion, repoVersion,
        versionDocId
    } = context;

    var versionCollection = db.collection(VERSION_COLLECTION);
    var currentVersion = storedVersion;

    for (var { version, scripts } of scheduledMigrationScripts) {
        for (var script of scripts) {
            var name = getScriptName(script);
            log.info(`running migration ${version}: ${name} ...`);
            try {
                await script(context);
            }
            catch (error) {
                error.message = (
                    `migration ${version}: ${name} failed: ${error.message}`
                );
                throw error;
            }
            log.info(`... done ${version}: ${name}`);
        }

        await versionCollection.updateOne(
            { _id: versionDocId },
            { $set: { current: version, previous: currentVersion }}
        );
        currentVersion = version;
    }

    context.storedVersion = currentVersion;
}

module.exports = runScheduledMigrationScripts;

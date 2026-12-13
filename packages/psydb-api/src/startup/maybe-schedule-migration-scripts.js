'use strict';
var semver = require('semver');
var log = require('./log');

// schedules every registered version with from < version <= to,
// in ascending order
var maybeScheduleMigrationScripts = async (context) => {
    var { maybeNeedsMigration, migrations } = context;
    if (!maybeNeedsMigration) {
        return;
    }

    var { from, to } = maybeNeedsMigration;

    for (var version of Object.keys(migrations)) {
        if (!semver.valid(version)) {
            throw new Error(`invalid migration version "${version}"`);
        }
    }

    var scheduled = (
        Object.keys(migrations)
        .filter(version => (
            semver.gt(version, from) && semver.lte(version, to)
        ))
        .sort(semver.compare)
        .map(version => ({ version, scripts: migrations[version] }))
        .filter(it => it.scripts.length > 0)
    );

    if (scheduled.length === 0) {
        log.info('no migration scripts to run');
        return;
    }

    context.scheduledMigrationScripts = scheduled;

    log.info('scheduled migration scripts:');
    for (var { version, scripts } of scheduled) {
        for (var script of scripts) {
            log.info(`  ${version}: ${getScriptName(script)}`);
        }
    }
}

var getScriptName = (script) => (
    script.migrationName || script.name || '(anonymous)'
);

maybeScheduleMigrationScripts.getScriptName = getScriptName;
module.exports = maybeScheduleMigrationScripts;

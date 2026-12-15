'use strict';
var semver = require('semver');

// turns the registry ({ '<version>': [ script, ... ] }) into a flat list
// in run order: ascending versions, scripts in registration order
//
// every migration is identified by "<version>/<name>", which is what
// gets stored once it was applied, so names must be unique per version
// and must not change after a migration ran anywhere
var listRegisteredMigrations = (migrations) => {
    var versions = Object.keys(migrations);
    for (var version of versions) {
        if (!semver.valid(version)) {
            throw new Error(`invalid migration version "${version}"`);
        }
    }

    var out = [];
    for (var version of versions.sort(semver.compare)) {
        var names = new Set();
        for (var script of migrations[version]) {
            if (typeof script !== 'function') {
                throw new Error(
                    `migration in ${version} is not a function`
                );
            }
            var name = getScriptName(script);
            if (!name) {
                throw new Error(
                    `migration in ${version} has no name; `
                    + 'set script.migrationName'
                );
            }
            if (names.has(name)) {
                throw new Error(`duplicate migration ${version}/${name}`);
            }
            names.add(name);

            out.push({ id: `${version}/${name}`, version, name, script });
        }
    }
    return out;
}

var getScriptName = (script) => (
    script.migrationName || script.name || undefined
);

module.exports = listRegisteredMigrations;
module.exports.getScriptName = getScriptName;

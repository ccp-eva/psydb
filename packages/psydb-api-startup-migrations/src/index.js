'use strict';
// Migration scripts by psydb version, run by
// @mpieva/psydb-api-startup-pipeline in ascending version order (and
// registration order within a version). Each one runs once per
// database: it is recorded in __psydb_migrations as "<version>/<name>",
// so the name must be unique within its version and must not change
// once it ran anywhere.
//
// production: on api startup every migration that wasnt applied yet and
//   whose version is <= the psydb version runs
// development ("npm run dev"): nothing runs on startup; use
//   "npm run migrate" in packages/psydb-api (also --list, --redo <id>);
//   migrations can be added to an unreleased version at any time
//
// A migration script is an async function receiving the startup context:
//   var myMigration = async ({ db, client, config }) => { ... };
//   myMigration.migrationName = 'my-migration'; // or a named function
//
// NOTE: prerelease versions sort before their release
// (0.102.0-rc.1 < 0.102.0), so a migration registered as '0.102.0'
// does not run on 0.102.0-rc.x in production
//
// e.g.
//   module.exports = {
//       '0.103.0': [ require('./0.103.0/foo'), require('./0.103.0/bar') ],
//   };
module.exports = {
    // NOTE: "0.103.0-0" is the lowest 0.103.0 prerelease, so this runs
    // on every 0.103.0-alpha/rc build and on 0.103.0 itself
    '0.103.0-0': [
        require('./0.103.0-0/drop-all-indexes'),
    ],
};

'use strict';
// Migration scripts by psydb version. On startup every version with
//   storedVersion < version <= repoVersion
// runs in ascending order; afterwards __psydb_version is set to it.
// A migration script is an async function receiving the startup context:
//   var myMigration = async ({ db, client, config }) => { ... };
//   myMigration.migrationName = 'my-migration'; // optional, for logs
//
// NOTE: prerelease versions sort before their release
// (0.102.0-rc.1 < 0.102.0), so a migration registered as '0.102.0'
// does not run on 0.102.0-rc.x
//
// e.g.
//   module.exports = {
//       '0.103.0': [ require('./0.103.0/foo'), require('./0.103.0/bar') ],
//   };
module.exports = {
};

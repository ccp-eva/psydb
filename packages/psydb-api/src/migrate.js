'use strict';
// Runs the startup migrations by hand (meant for development, where the
// api doesnt run them on startup; see "dev" in package.json).
//
//   npm run migrate                  run every migration not applied yet
//                                    (regardless of the psydb version)
//   npm run migrate -- --list        show all migrations and their status
//   npm run migrate -- --redo <id>   restore the dump taken right before
//                                    <id> ran (every change since then is
//                                    lost), then run everything pending;
//                                    <id> is "<version>/<name>"
//
// Migrations are registered in @mpieva/psydb-api-startup-migrations.
process.env.TZ = 'UTC';

var psydbConfig = require('@mpieva/psydb-api-config');
var { runMigrateCommand } = require('@mpieva/psydb-api-startup-pipeline');
var migrations = require('@mpieva/psydb-api-startup-migrations');
var { createMissingIndexes } = require('@mpieva/psydb-api-mongo-indexes');

var usage = [
    'usage:',
    '  npm run migrate',
    '  npm run migrate -- --list',
    '  npm run migrate -- --redo <version>/<name>',
].join('\n');

var parseArgs = (argv) => {
    var out = {};
    for (var i = 0; i < argv.length; i += 1) {
        var arg = argv[i];
        if (arg === '--list') {
            out.list = true;
        }
        else if (arg === '--redo') {
            out.redo = argv[i + 1];
            i += 1;
            if (!out.redo) {
                throw new Error('--redo needs a migration id');
            }
        }
        else {
            throw new Error(`unknown argument "${arg}"`);
        }
    }
    return out;
}

var main = async () => {
    var args = parseArgs(process.argv.slice(2));
    await runMigrateCommand({
        config: psydbConfig,
        migrations,
        createMissingIndexes,
        ...args,
    });
}

main().then(
    () => process.exit(0),
    (error) => {
        console.error(error.message);
        if (/unknown argument|needs a migration id/.test(error.message)) {
            console.error(usage);
        }
        process.exit(1);
    }
);

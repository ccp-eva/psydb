// NOTE: forcing UTC here since dumps from
// diffrent servers that use DateOnlyServerSide
// would get incompatible with one another
// when servers have different timezones
process.env.TZ = 'UTC';

//require('debug').enable('json-schema-lazy-resolve-oneof*,psydb:*');
require('debug').enable('psydb:*');

var Koa = require('koa');
var KeyGrip = require('keygrip');
var psydbConfig = require('@mpieva/psydb-api-config');
var createApi = require('./middleware/api');
var runStartupPipeline = require('@mpieva/psydb-api-startup-pipeline');
var startupMigrations = require('@mpieva/psydb-api-startup-migrations');
var { createMissingIndexes } = require('@mpieva/psydb-api-mongo-indexes');

var main = async () => {
    // NOTE: see @mpieva/psydb-api-startup-pipeline; checks the db,
    // runs pending migrations (with dump/restore) and creates
    // missing indexes
    await runStartupPipeline({
        config: psydbConfig,
        migrations: startupMigrations,
        createMissingIndexes,
    });

    var app = new Koa();

    var { sessionSig = {} } = psydbConfig;

    if (sessionSig.keys) {
        app.keys = new KeyGrip(
            sessionSig.keys,
            sessionSig.digest || 'sha256'
        );
    }

    app.use(
        createApi({
            app,
            config: psydbConfig,
            prefix: '/'
        })
    );

    app.listen(3012);
}

main().catch((error) => {
    console.error(error);
    // NOTE: exit explicitly; open handles (e.g. db connections)
    // would otherwise keep the process alive without listening
    process.exit(1);
});

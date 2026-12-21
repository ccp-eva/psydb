'use strict';
// NOTE: forcing UTC here since dumps from
// diffrent servers that use DateOnlyServerSide
// would get incompatible with one another
// when servers have different timezones
process.env.TZ = 'UTC';

//require('debug').enable('*');

var Koa = require('koa');
var compose = require('koa-compose');
var KeyGrip = require('keygrip');

var config = require('@mpieva/psydb-api-config');
var createApi = require('@mpieva/psydb-api');
var runStartupPipeline = require('@mpieva/psydb-api-startup-pipeline');
var startupMigrations = require('@mpieva/psydb-api-startup-migrations');
var { createMissingIndexes } = require('@mpieva/psydb-api-mongo-indexes');

var withStaticContent = require('./with-static-content');
var withIndexHtmlRoute = require('./with-index-html-route');
var bundlePath = require('./bundle-path');

var createServer = async (bag) => {
    // NOTE: see @mpieva/psydb-api-startup-pipeline; checks the db,
    // runs pending migrations (with dump/restore) and creates
    // missing indexes
    await runStartupPipeline({
        config,
        migrations: startupMigrations,
        createMissingIndexes,
    });

    var app = new Koa();

    var { sessionSig = {} } = config;

    if (sessionSig.keys) {
        app.keys = new KeyGrip(
            sessionSig.keys,
            sessionSig.digest || 'sha256'
        );
    }

    var composition = compose([
        await createApi({
            app,
            config,
            prefix: '/api'
        }),
        withStaticContent({
            from: bundlePath,
            toPublic: '/'
        }),
        withIndexHtmlRoute({
            bundlePath
        })
    ]);

    app.use(composition);
    app.listen(8080);

    return app;
}

module.exports = createServer;

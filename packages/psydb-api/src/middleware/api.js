'use strict';
//var CustomConsole = require('./custom-console');
//global.console = new CustomConsole(process.stdout, process.stderr);

var compose = require('koa-compose');
var { twoFactorAuth } = require('@mpieva/psydb-api-lib');
var withMongoDB = require('@mpieva/psydb-mongo-adapter').createMiddleware;

var withApiConfig = require('./with-api-config');
var withNowDate = require('./with-now-date');
var withClientTimezone = require('./with-client-timezone');
var withClientI18N = require('./with-client-i18n');
var withSession = require('./session');
var withErrorHandling = require('./errors');
var withContentEncodingProtection = require('./content-encoding-protection');
var withRouting = require('./routing');

var encodeBrandingLogos = require('./encode-branding-logos');

var createApi = (bag) => {
    var { app, config, prefix = '/' } = bag;

    twoFactorAuth.verifyEncryptionKey(config);
    encodeBrandingLogos(config);

    var composition = compose([
        withApiConfig(config),
        withNowDate(), // TODO: pass now to mq/rohrpost
        withErrorHandling(),
        withContentEncodingProtection(),
        withClientTimezone(),
        withClientI18N(),
        withMongoDB(config.db),
        withSession(app, config),
        
        withRouting({ prefix }),
    ]);

    return composition;
}

module.exports = createApi;

'use strict';
var withKoaSession = require('koa-session');
var { SessionStore, createSessionKey } = require('./session-store');

// NOTE: sessions are stored in the db, the cookie only contains the key;
// to end them see psydb-api-lib/src/sessions
var withSession = (app, config) => withKoaSession({
    signed: app.keys ? true : false, // config.keygrip
    //rolling: true, // reset cookie/ttl every request
    renew: true, // renew session when close to ttl end
    ...(config.session || {}),

    ContextStore: SessionStore,
    genid: createSessionKey,
    externalKey: {
        get: (context) => {
            var { sessionOptions } = context;
            return context.cookies.get(sessionOptions.key, sessionOptions);
        },
        // NOTE: the store might have changed the key
        // thats why the one that is passed in is not used
        set: (context) => {
            var { sessionOptions, sessionKey } = context;
            context.cookies.set(
                sessionOptions.key, sessionKey, sessionOptions
            );
        },
    },
}, app);

module.exports = withSession;

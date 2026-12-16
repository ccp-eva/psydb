'use strict';
var {
    ResponseBody, validateOrThrow, twoFactorAuth, sessions
} = require('@mpieva/psydb-api-lib');

var { verifyAccess, verifyPassword } = require('./lib');
var { Remove: Schema } = require('./schemas');

var remove = async (context, next) => {
    var { db, request, sessionId, session: { personnelId }} = context;
    await verifyAccess(context);

    validateOrThrow({ schema: Schema(), payload: request.body });

    var { password } = request.body;
    await verifyPassword({ db, personnelId, password });
    await twoFactorAuth.authenticator.remove({ db, personnelId });
    // NOTE: must happen afterwards, so that nobody can sign in
    // with the old authenticator in between
    await sessions.revokeSessions({
        db, personnelId, keepSessionId: sessionId
    });

    context.body = ResponseBody({ data: {}});
    await next();
}

module.exports = remove;

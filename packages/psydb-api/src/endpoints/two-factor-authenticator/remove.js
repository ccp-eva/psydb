'use strict';
var {
    ResponseBody, validateOrThrow, twoFactorAuth
} = require('@mpieva/psydb-api-lib');

var { verifyAccess, verifyPassword } = require('./lib');
var { Remove: Schema } = require('./schemas');

var remove = async (context, next) => {
    var { db, request, session } = context;
    var { personnelId } = session;
    await verifyAccess(context);

    validateOrThrow({ schema: Schema(), payload: request.body });

    var { password } = request.body;
    await verifyPassword({ db, personnelId, password });
    await twoFactorAuth.authenticator.remove({ db, personnelId });
    // NOTE: must happen afterwards, so that nobody can sign in
    // with the old authenticator in between
    await twoFactorAuth.revokeSessions({
        db, personnelId, keepSession: session
    });

    context.body = ResponseBody({ data: {}});
    await next();
}

module.exports = remove;

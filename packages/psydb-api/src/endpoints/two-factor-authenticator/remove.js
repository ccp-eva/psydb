'use strict';
var {
    ResponseBody, validateOrThrow, twoFactorAuth
} = require('@mpieva/psydb-api-lib');

var { verifyAccess, verifyPassword } = require('./lib');
var { Remove: Schema } = require('./schemas');

var remove = async (context, next) => {
    var { db, request, session: { personnelId }} = context;
    await verifyAccess(context);

    validateOrThrow({ schema: Schema(), payload: request.body });

    var { password } = request.body;
    await verifyPassword({ db, personnelId, password });
    await twoFactorAuth.authenticator.remove({ db, personnelId });

    context.body = ResponseBody({ data: {}});
    await next();
}

module.exports = remove;

'use strict';
var {
    ResponseBody, validateOrThrow, twoFactorAuth
} = require('@mpieva/psydb-api-lib');

var { getPrimaryEmail } = require('../two-factor-code/lib');
var { verifyAccess, verifyPassword } = require('./lib');
var { Setup: Schema } = require('./schemas');

var setup = async (context, next) => {
    var { db, request, apiConfig, session: { personnelId }} = context;
    var { self, isDuringSignIn } = await verifyAccess(context, {
        allowDuringSignIn: true
    });

    validateOrThrow({ schema: Schema(), payload: request.body });

    // NOTE: during sign-in the password was checked just now
    if (!isDuringSignIn) {
        var { password } = request.body;
        await verifyPassword({ db, personnelId, password });
    }

    var { secret, url } = await twoFactorAuth.authenticator.startSetup({
        db, apiConfig, personnelId,
        account: getPrimaryEmail(self.record) || String(personnelId),
    });

    context.body = ResponseBody({ data: { secret, url }});
    await next();
}

module.exports = setup;

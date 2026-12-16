'use strict';
var {
    ApiError, ResponseBody, validateOrThrow, twoFactorAuth
} = require('@mpieva/psydb-api-lib');

var { reserveAttemptOrThrow } = require('../two-factor-code/lib');
var { verifyAccess } = require('./lib');
var { Confirm: Schema } = require('./schemas');

var confirm = async (context, next) => {
    var { db, request, session, apiConfig } = context;
    var { personnelId } = session;
    var { isDuringSignIn } = await verifyAccess(context, {
        allowDuringSignIn: true
    });

    validateOrThrow({ schema: Schema(), payload: request.body });

    await reserveAttemptOrThrow({ db, personnelId });

    var recoveryCodes = await twoFactorAuth.authenticator.confirmSetup({
        db, apiConfig, personnelId,
        inputCode: request.body.code,
        onlyWhenNotEnrolled: isDuringSignIn,
    });
    if (!recoveryCodes) {
        throw new ApiError(803);
    }

    await twoFactorAuth.clearAttempts({ db, personnelId });
    session.hasFinishedTwoFactorAuth = true;

    context.body = ResponseBody({ data: { recoveryCodes }});
    await next();
}

module.exports = confirm;

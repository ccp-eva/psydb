'use strict';
var {
    ApiError, ResponseBody, validateOrThrow, twoFactorAuth, sessions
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

    var isReplacement = await twoFactorAuth.authenticator.isEnrolled({
        db, personnelId
    });
    var recoveryCodes = await twoFactorAuth.authenticator.confirmSetup({
        db, apiConfig, personnelId,
        inputCode: request.body.code,
        onlyWhenNotEnrolled: isDuringSignIn,
    });
    if (!recoveryCodes) {
        throw new ApiError(803);
    }

    // NOTE: the old authenticator might be in the wrong hands
    if (isReplacement) {
        await sessions.revokeSessions({
            db, personnelId, keepSessionId: context.sessionId
        });
    }

    await twoFactorAuth.clearAttempts({ db, personnelId });
    if (isDuringSignIn) {
        session.hasFinishedTwoFactorAuth = true;
        context.regenerateSession();
    }

    context.body = ResponseBody({ data: { recoveryCodes }});
    await next();
}

module.exports = confirm;

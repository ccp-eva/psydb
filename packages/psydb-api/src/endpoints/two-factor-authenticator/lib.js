'use strict';
var debug = require('debug')('psydb:api:endpoints:two-factor-authenticator');
var bcrypt = require('bcryptjs');

var {
    ApiError, twoFactorAuth, withRetracedErrors
} = require('@mpieva/psydb-api-lib');
var { fetchSelfFromSession } = require('../two-factor-code/lib');

// there are two situations in which an authenticator can be set up:
//     a) user is fully signed in
//     b) during sign-in after the password check, but only when the
//        authenticator is the only method and the user has none yet
var verifyAccess = async (context, { allowDuringSignIn = false } = {}) => {
    var { db, session, apiConfig } = context;
    var { personnelId, hasFinishedTwoFactorAuth } = session;

    var self = await fetchSelfFromSession(context);

    if (!twoFactorAuth.getEnabledMethods(apiConfig).authenticator) {
        debug('authenticator is not enabled');
        throw new ApiError(400, 'AuthenticatorNotEnabled');
    }

    if (!hasFinishedTwoFactorAuth) {
        var method = await twoFactorAuth.getRequiredMethod({
            db, apiConfig, personnelId
        });
        if (!(allowDuringSignIn && method === 'authenticator-setup')) {
            throw new ApiError(801);
        }
    }

    return { self, isDuringSignIn: !hasFinishedTwoFactorAuth };
}

var verifyPassword = async ({ db, personnelId, password }) => {
    var shadow = await withRetracedErrors(
        db.collection('personnelShadow').findOne({ _id: personnelId })
    );
    if (!shadow || !bcrypt.compareSync(password || '', shadow.passwordHash)) {
        throw new ApiError(400, 'PasswordMismatch');
    }
}

module.exports = { verifyAccess, verifyPassword };

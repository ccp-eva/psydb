'use strict';
var debug = require('debug')('psydb:api:endpoints:two-factor-code');
var { ApiError, Self, twoFactorAuth } = require('@mpieva/psydb-api-lib');

// NOTE: these endpoints are used while the session has passed the password
// check but not 2fa yet, so they cannot use the withSelfAuth() middleware
var fetchSelfFromSession = async (context) => {
    var { db, session } = context;
    var { personnelId } = session;

    if (!personnelId) {
        debug('cant get personnelId from session');
        throw new ApiError(401);
    }

    var self = await Self({ db, query: { _id: personnelId }});
    var { record, researchGroupIds, hasRootAccess } = self;

    if (!record) {
        debug('personnel record not found');
        throw new ApiError(401);
    }
    if (!hasRootAccess && researchGroupIds.length < 1) {
        debug('user has no researchgroup and is not root user');
        throw new ApiError(401);
    }
    if (!record.scientific.state.canLogIn) {
        debug('user is not allowed to log in');
        throw new ApiError(401);
    }
    if (await twoFactorAuth.isSessionRevoked({ db, session })) {
        debug('session was revoked');
        throw new ApiError(401);
    }

    return self;
}

var getPrimaryEmail = (record) => {
    var { emails } = record.gdpr.state;
    return (
        Array.isArray(emails)
        ? emails.find(it => it.isPrimary)?.email
        : undefined
    );
}

var reserveAttemptOrThrow = async ({ db, personnelId }) => {
    if (!await twoFactorAuth.reserveAttempt({ db, personnelId })) {
        debug('too many attempts');
        throw new ApiError(804);
    }
}

module.exports = {
    fetchSelfFromSession,
    getPrimaryEmail,
    reserveAttemptOrThrow,
};

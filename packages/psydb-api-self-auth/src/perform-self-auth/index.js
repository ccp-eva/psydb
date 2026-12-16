'use strict';
var debug = require('debug')('psydb:api-self-auth:performSelfAuth');
var { ApiError, Self, twoFactorAuth } = require('@mpieva/psydb-api-lib');
var maybeHandleApiKeyAuth = require('./maybe-handle-api-key-auth');

var performSelfAuth = async (bag) => {
    var { db, session, apiConfig, enableApiKeyAuth, request, ip } = bag;
    var { personnelId, hasFinishedTwoFactorAuth } = session;

    var verifiedApiKey = undefined;
    if (!personnelId && enableApiKeyAuth) {
        personnelId = await maybeHandleApiKeyAuth({
            db, request, ip, apiConfig
        });
        if (personnelId) {
            verifiedApiKey = request.query.apiKey;
        }
    }

    if (!personnelId) {
        debug('cant get personnelId from session or apiKey');
        throw new ApiError(401); // TODO
    }

    // FIXME: maybe pass personnelId w/o query and
    // query db in self itself
    var self = await Self({
        db,
        query: { _id: personnelId },
        apiKey: verifiedApiKey,
        // see FIXME in self
        /*projection: {
            'scientific.state': true,
            'gdpr.state': true
        }*/
    });

    var {
        record,
        researchGroupIds,
        hasRootAccess,
    } = self;

    if (!record) {
        debug('personnel record not found');
        throw new ApiError(401); // TODO: 401
    }

    if (!hasRootAccess && researchGroupIds.length < 1) {
        debug('user has no researchgroup and is not root user');
        throw new ApiError(401); // TODO: 401
    }

    // NOTE: sessions are stored in the cookie and cant be revoked, so this is
    // checked on every request; api keys are excluded since they may belong
    // to accounts that are not supposed to log in
    if (!verifiedApiKey && !record.scientific.state.canLogIn) {
        debug('user is not allowed to log in');
        throw new ApiError(401);
    }

    // NOTE: happens when the authenticator was reset, removed or replaced
    if (
        !verifiedApiKey
        && await twoFactorAuth.isSessionRevoked({ db, session })
    ) {
        debug('session was revoked');
        throw new ApiError(401);
    }

    // NOTE: api keys are not subject to 2fa; only skip it when the key was
    // actually verified, not when there just is one in the query
    if (!verifiedApiKey && !hasFinishedTwoFactorAuth) {
        var enabledMethods = twoFactorAuth.getEnabledMethods(apiConfig);
        if (enabledMethods.email || enabledMethods.authenticator) {
            debug('2FA is not finished');
            throw new ApiError(801);
        }
    }

    // TODO: we need to store passwords in another collection
    // see Self() for more on this
    // NOTE: this should be obsolete
    delete self.record.gdpr.state.internals.passwordHash;

    return self;
}

module.exports = performSelfAuth;

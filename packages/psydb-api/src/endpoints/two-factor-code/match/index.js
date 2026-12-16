'use strict';
var debug = require('debug')('psydb:api:endpoints:two-factor-code:match');

var {
    ApiError,
    validateOrThrow,
    twoFactorAuth,
} = require('@mpieva/psydb-api-lib');

var { fetchSelfFromSession, reserveAttemptOrThrow } = require('../lib');
var Schema = require('./schema');

var match = async (context, next) => {
    var { db, session, request, apiConfig } = context;
    var { personnelId } = session;

    var self = await fetchSelfFromSession(context);

    validateOrThrow({
        schema: Schema(),
        payload: request.body
    });

    var inputCode = request.body.twoFactorCode.trim();

    var method = await twoFactorAuth.getRequiredMethod({
        db, apiConfig, personnelId
    });
    debug('required method:', method);

    if (method && !session.hasFinishedTwoFactorAuth) {
        if (method === 'authenticator-setup') {
            throw new ApiError(801);
        }

        await reserveAttemptOrThrow({ db, personnelId });

        var consume = (
            method === 'authenticator'
            ? twoFactorAuth.authenticator.consumeCode
            : twoFactorAuth.consumeCode
        );
        if (!await consume({ db, apiConfig, personnelId, inputCode })) {
            debug('2FA code mismatch');
            throw new ApiError(803);
        }

        await twoFactorAuth.clearAttempts({ db, personnelId });
        session.hasFinishedTwoFactorAuth = true;
        context.regenerateSession();
    }

    // TODO: we need to store passwords in another collection
    // see Self() for more on this
    delete self.record.gdpr.state.internals.passwordHash;

    context.body = {
        metadata: { status: 200 },
        data: {
            record: self.record,
            systemRole: self.systemRole,
        }
    };
    await next();
}

module.exports = match;

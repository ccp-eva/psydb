'use strict';
var debug = require('debug')('psydb:api:endpoints:two-factor-code:resend');

var {
    ApiError,
    validateOrThrow,
    twoFactorAuth,
} = require('@mpieva/psydb-api-lib');

var { fetchSelfFromSession, getPrimaryEmail } = require('../lib');
var Schema = require('./schema');

var resend = async (context, next) => {
    var { db, session, request, apiConfig } = context;
    var { personnelId, hasFinishedTwoFactorAuth } = session;

    var { record } = await fetchSelfFromSession(context);

    if (hasFinishedTwoFactorAuth) {
        debug('already finished 2fa');
        throw new ApiError(400);
    }

    validateOrThrow({
        schema: Schema(),
        payload: request.body
    });

    var method = await twoFactorAuth.getRequiredMethod({
        db, apiConfig, personnelId
    });
    if (method !== 'email') {
        debug('user does not use 2fa via email');
        throw new ApiError(400);
    }

    await twoFactorAuth.generateAndSendCode({
        db, personnelId, recipientEmail: getPrimaryEmail(record)
    });

    context.body = {
        metadata: { status: 200 },
        data: {}
    };
    await next();
}

module.exports = resend;

'use strict';
var debug = require('debug')('psydb:api:message-handlers');

var bcrypt = require('bcryptjs');
var { ApiError, sessions } = require('@mpieva/psydb-api-lib');
var {
    SimpleHandler,
    assertPasswordStrength,
} = require('../../../lib/');

var createSchema = require('./schema');

var handler = SimpleHandler({
    messageType: 'self/set-password',
    createSchema,
});

handler.checkAllowedAndPlausible = async (context) => {
    var {
        db,
        personnelId,
        message,
        cache,
    } = context;

    var { currentPassword, newPassword } = message.payload;

    var shadow = await (
        db.collection('personnelShadow')
        .findOne({ _id: personnelId }, { projection: {
            'passwordHash': true,
        }})
    );
    var { passwordHash } = shadow;

    if (bcrypt.compareSync(currentPassword, passwordHash)) {
        debug('passwords match');
    }
    else {
        throw new ApiError(400, 'PasswordMismatch');
    }

    var personnelRecord = await (
        db.collection('personnel')
        .findOne({ _id: personnelId }, { projection: {
            'gdpr.state.firstname': true,
            'gdpr.state.lastname': true,
            'gdpr.state.emails': true,
        }})
    );

    assertPasswordStrength({
        password: newPassword,
        personnelRecord,
        currentPasswordHash: passwordHash,
    });
}

handler.triggerSystemEvents = async (context) => {
    var now = new Date();

    var {
        db,
        rohrpost,
        message,
        personnelId,
        sessionId,
        dispatch,
    } = context;
    
    var { newPassword } = message.payload;
    var newPasswordHash = bcrypt.hashSync(newPassword, 10);

    await db.collection('personnelShadow').updateOne(
        { _id: personnelId },
        { $set: {
            setAt: now,
            setBy: personnelId,
            passwordHash: newPasswordHash,
        }},
        { upsert: true }
    );

    // NOTE: ends all sessions except for the current one
    await sessions.revokeSessions({
        db, personnelId, keepSessionId: sessionId
    });

    await dispatch({
        collection: 'personnel',
        channelId: personnelId,
        subChannelKey: 'gdpr',
        payload: { $set: {
            'gdpr.state.internals.lastPasswordChange': now,
        }}
    });
}

module.exports = handler;

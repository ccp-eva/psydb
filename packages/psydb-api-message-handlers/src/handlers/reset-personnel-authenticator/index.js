'use strict';
var { ApiError, twoFactorAuth, sessions } = require('@mpieva/psydb-api-lib');
var { SimpleHandler, isProtectedRootAccount } = require('../../lib');

// for staff members who lost their authenticator and recovery codes;
// also ends all of their sessions in case it was stolen
var handler = SimpleHandler({
    messageType: 'reset-personnel-authenticator',
    createSchema: require('./schema'),
});

handler.checkAllowedAndPlausible = async (context) => {
    var { db, message, permissions } = context;

    if (!permissions.hasFlag('canSetPersonnelPassword')) {
        throw new ApiError(403);
    }

    var record = await (
        db.collection('personnel').findOne({ _id: message.payload.id })
    );
    if (!record) {
        throw new ApiError(400);
    }

    if (isProtectedRootAccount({ record, permissions })) {
        throw new ApiError(403);
    }
}

handler.triggerSystemEvents = async (context) => {
    var { db, message } = context;
    var { id: personnelId } = message.payload;

    await twoFactorAuth.authenticator.remove({ db, personnelId });
    // NOTE: must happen afterwards, so that nobody can sign in
    // with the old authenticator in between
    await sessions.revokeSessions({ db, personnelId });
}

module.exports = handler;

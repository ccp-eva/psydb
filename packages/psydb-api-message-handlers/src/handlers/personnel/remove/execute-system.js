'use strict';
var { withRetracedErrors, twoFactorAuth, sessions } = require('@mpieva/psydb-api-lib');

var executeSystemEvents = async (context) => {
    var { db, dispatch, message, now } = context;
    var { _id } = message.payload;

    await withRetracedErrors(
        db.collection('personnelShadow').deleteOne({ _id })
    );

    await twoFactorAuth.authenticator.remove({ db, personnelId: _id });
    await sessions.revokeSessions({ db, personnelId: _id });

    await dispatch.makeMrproperMultiplexed({
        collection: 'personnel', channelIds: [ _id ], now
    });
}

module.exports = { executeSystemEvents }

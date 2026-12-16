'use strict';
var withRetracedErrors = require('../with-retraced-errors');

// NOTE: sessions are stored in the cookie and cant be deleted by the server;
// instead every session remembers the users session epoch at sign-in, and
// is only valid as long as that did not change.
// A missing epoch counts as 0 (i.e. nothing was revoked yet)
// {
//     _id: personnelId,
//     epoch: 1
// }
var COLLECTION = 'personnelSessionEpochs';

var getSessionEpoch = async ({ db, personnelId }) => {
    var record = await withRetracedErrors(
        db.collection(COLLECTION).findOne({ _id: personnelId })
    );
    return record?.epoch || 0;
}

var isSessionRevoked = async ({ db, session }) => {
    var { personnelId, sessionEpoch = 0 } = session;
    return sessionEpoch !== await getSessionEpoch({ db, personnelId });
}

// ends all sessions of the user; when a session is passed that one is kept
var revokeSessions = async ({ db, personnelId, keepSession }) => {
    var { value } = await withRetracedErrors(
        db.collection(COLLECTION).findOneAndUpdate(
            { _id: personnelId },
            { $inc: { epoch: 1 }},
            { upsert: true, returnDocument: 'after' }
        )
    );
    if (keepSession) {
        keepSession.sessionEpoch = value.epoch;
    }
}

module.exports = { getSessionEpoch, isSessionRevoked, revokeSessions };

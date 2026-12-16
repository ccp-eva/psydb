'use strict';
var withRetracedErrors = require('./with-retraced-errors');

// {
//     _id: hash of the session id in the cookie,
//     personnelId,
//     data: { personnelId, hasFinishedTwoFactorAuth, ... },
//     expiresAt
// }
// NOTE: created and updated by psydb-api/src/middleware/session-store
var SESSION_COLLECTION = 'personnelSession';

// ends all sessions of the user, except for the one with keepSessionId
// (that is context.sessionId); api keys are not affected
var revokeSessions = async ({ db, personnelId, keepSessionId }) => {
    await withRetracedErrors(
        db.collection(SESSION_COLLECTION).deleteMany({
            personnelId,
            ...(keepSessionId && { _id: { $ne: keepSessionId }})
        })
    );
}

module.exports = { SESSION_COLLECTION, revokeSessions };

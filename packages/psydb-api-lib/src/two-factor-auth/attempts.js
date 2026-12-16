'use strict';
var withRetracedErrors = require('../with-retraced-errors');

var MAX_ATTEMPTS = 5;
var WINDOW_MS = 15 * 60 * 1000;

// NOTE: counts the attempt before the code is checked, so that parallel
// requests can not exceed the limit; the limit is per user and not per code,
// so requesting a new code does not grant additional attempts
var reserveAttempt = async (bag) => {
    var { db, personnelId, now = new Date() } = bag;

    var isWindowActive = { $gt: [ '$expiresAt', now ]};
    var { value } = await withRetracedErrors(
        db.collection('twoFactorAuthAttempts').findOneAndUpdate(
            { _id: personnelId },
            [{ $set: {
                count: { $cond: [
                    isWindowActive, { $add: [ '$count', 1 ]}, 1
                ]},
                expiresAt: { $cond: [
                    isWindowActive,
                    '$expiresAt',
                    new Date(now.getTime() + WINDOW_MS)
                ]},
            }}],
            { upsert: true, returnDocument: 'after' }
        )
    );

    return value.count <= MAX_ATTEMPTS;
}

var clearAttempts = async (bag) => {
    var { db, personnelId } = bag;
    await withRetracedErrors(
        db.collection('twoFactorAuthAttempts').deleteOne({ _id: personnelId })
    );
}

module.exports = { reserveAttempt, clearAttempts, MAX_ATTEMPTS };

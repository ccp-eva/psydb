'use strict';
var withRetracedErrors = require('../with-retraced-errors');

// NOTE: checks and removes in one step so that a code only works once
var consumeCode = async (bag) => {
    var { db, personnelId, inputCode, now = new Date() } = bag;

    var { deletedCount } = await withRetracedErrors(
        db.collection('twoFactorAuthCodes').deleteOne({
            personnelId,
            code: String(inputCode),
            expiresAt: { $gt: now },
        })
    );
    return deletedCount === 1;
}

module.exports = consumeCode;

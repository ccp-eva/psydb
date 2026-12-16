'use strict';
var crypto = require('crypto');
var withRetracedErrors = require('../with-retraced-errors');
var totp = require('./totp');
var areRecoveryCodesEnabled = require('./are-recovery-codes-enabled');
var { encryptSecret, decryptSecret } = require('./secret-encryption');

// {
//     _id: personnelId,
//     pending: { secret, createdAt },
//     active: { secret, confirmedAt, lastUsedStep, recoveryCodeHashes }
// }
// NOTE: secrets are encrypted, see ./secret-encryption
// NOTE: 'pending' replaces 'active' once confirmed, so the old authenticator
// keeps working when the setup of a new one is aborted
var COLLECTION = 'twoFactorAuthenticators';
var RECOVERY_CODE_COUNT = 10;

var find = ({ db, personnelId }) => withRetracedErrors(
    db.collection(COLLECTION).findOne({ _id: personnelId })
);

var isEnrolled = async (bag) => !!(await find(bag))?.active;

var getStatus = async (bag) => {
    var record = await find(bag);
    return {
        isEnrolled: !!record?.active,
        remainingRecoveryCodes: (
            record?.active?.recoveryCodeHashes.length || 0
        ),
    };
}

var startSetup = async (bag) => {
    var { db, apiConfig, personnelId, account, issuer = 'PsyDB' } = bag;
    var secret = totp.generateSecret();
    var encrypted = encryptSecret({ apiConfig, personnelId, secret });

    await withRetracedErrors(
        db.collection(COLLECTION).updateOne(
            { _id: personnelId },
            { $set: { pending: {
                secret: encrypted, createdAt: new Date()
            }}},
            { upsert: true }
        )
    );

    return { secret, url: totp.createURL({ secret, issuer, account }) };
}

// returns recovery codes in plain text (only time they are available),
// an empty array when they are disabled, or undefined when the code is wrong
var confirmSetup = async (bag) => {
    var {
        db, apiConfig, personnelId, inputCode,
        onlyWhenNotEnrolled = false, now = new Date()
    } = bag;

    var record = await find({ db, personnelId });
    var encrypted = record?.pending?.secret;
    if (!encrypted) {
        return undefined;
    }

    var secret = decryptSecret({ apiConfig, personnelId, encrypted });
    var step = totp.findMatchingStep({
        secret, code: inputCode.replace(/\s+/g, ''), now
    });
    if (step === undefined) {
        return undefined;
    }

    var recoveryCodes = (
        areRecoveryCodesEnabled(apiConfig) ? generateRecoveryCodes() : []
    );
    var { matchedCount } = await withRetracedErrors(
        db.collection(COLLECTION).updateOne(
            {
                _id: personnelId,
                'pending.secret': encrypted,
                ...(onlyWhenNotEnrolled && { active: { $exists: false }}),
            },
            {
                $set: { active: {
                    secret: encrypted,
                    confirmedAt: now,
                    lastUsedStep: step,
                    recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
                }},
                $unset: { pending: true }
            }
        )
    );

    return matchedCount === 1 ? recoveryCodes : undefined;
}

// accepts codes from the app as well as recovery codes; both work only once
var consumeCode = async (bag) => {
    var { db, apiConfig, personnelId, inputCode, now = new Date() } = bag;

    var record = await find({ db, personnelId });
    if (!record?.active) {
        return false;
    }
    var { secret: encrypted } = record.active;
    var code = inputCode.replace(/\s+/g, '');

    if (/^\d{6}$/.test(code)) {
        var secret = decryptSecret({ apiConfig, personnelId, encrypted });
        var step = totp.findMatchingStep({ secret, code, now });
        if (step === undefined) {
            return false;
        }
        var { matchedCount } = await withRetracedErrors(
            db.collection(COLLECTION).updateOne(
                {
                    _id: personnelId,
                    'active.secret': encrypted,
                    'active.lastUsedStep': { $lt: step }
                },
                { $set: { 'active.lastUsedStep': step }}
            )
        );
        return matchedCount === 1;
    }
    else {
        // NOTE: codes might exist from before they were disabled
        if (!areRecoveryCodesEnabled(apiConfig)) {
            return false;
        }
        var hash = hashRecoveryCode(code);
        var { modifiedCount } = await withRetracedErrors(
            db.collection(COLLECTION).updateOne(
                { _id: personnelId, 'active.recoveryCodeHashes': hash },
                { $pull: { 'active.recoveryCodeHashes': hash }}
            )
        );
        return modifiedCount === 1;
    }
}

var remove = async ({ db, personnelId }) => {
    await withRetracedErrors(
        db.collection(COLLECTION).deleteOne({ _id: personnelId })
    );
}

// NOTE: 50 bits of randomness each; thats why an unsalted hash is sufficient
var generateRecoveryCodes = () => (
    Array.from({ length: RECOVERY_CODE_COUNT }, () => {
        var str = totp.encodeBase32(crypto.randomBytes(7)).slice(0, 10);
        return `${str.slice(0, 5)}-${str.slice(5)}`;
    })
);

var hashRecoveryCode = (code) => (
    crypto.createHash('sha256')
    .update(code.toUpperCase().replace(/[^A-Z2-7]/g, ''))
    .digest('hex')
);

module.exports = {
    isEnrolled, getStatus,
    startSetup, confirmSetup,
    consumeCode, remove,
};

'use strict';
var crypto = require('crypto');
var getEnabledMethods = require('./get-enabled-methods');

var VERSION = 'v1';
var ALGORITHM = 'aes-256-gcm';
var MIN_KEY_LENGTH = 32;

// NOTE: called on api startup, so that a missing key is noticed
// right away and not when the first user sets up an authenticator
var verifyEncryptionKey = (apiConfig) => {
    if (getEnabledMethods(apiConfig).authenticator) {
        getKey(apiConfig);
    }
}

var getKey = (apiConfig) => {
    var { encryptionKey } = apiConfig?.twoFactorAuth?.authenticator || {};
    if (
        typeof encryptionKey !== 'string'
        || encryptionKey.trim().length < MIN_KEY_LENGTH
    ) {
        throw new Error(
            'config: twoFactorAuth.authenticator.encryptionKey must be set'
            + ` to a random string with at least ${MIN_KEY_LENGTH} characters`
            + ' when the authenticator is enabled'
        );
    }
    return crypto.createHash('sha256').update(encryptionKey.trim()).digest();
}

// NOTE: personnelId is authenticated as well, so an encrypted secret
// can not be copied over to another user
var encryptSecret = ({ apiConfig, personnelId, secret }) => {
    var iv = crypto.randomBytes(12);
    var cipher = crypto.createCipheriv(ALGORITHM, getKey(apiConfig), iv);
    cipher.setAAD(Buffer.from(String(personnelId)));

    var data = Buffer.concat([ cipher.update(secret, 'utf8'), cipher.final() ]);
    return [
        VERSION, ...[ iv, cipher.getAuthTag(), data ].map(it => (
            it.toString('base64')
        ))
    ].join(':');
}

var decryptSecret = ({ apiConfig, personnelId, encrypted }) => {
    var key = getKey(apiConfig);
    try {
        var [ version, ...parts ] = encrypted.split(':');
        if (version !== VERSION || parts.length !== 3) {
            throw new Error('unknown format');
        }
        var [ iv, tag, data ] = parts.map(it => Buffer.from(it, 'base64'));

        var decipher = crypto.createDecipheriv(
            ALGORITHM, key, iv, { authTagLength: 16 }
        );
        decipher.setAAD(Buffer.from(String(personnelId)));
        decipher.setAuthTag(tag);
        return Buffer.concat([
            decipher.update(data), decipher.final()
        ]).toString('utf8');
    }
    catch (e) {
        throw new Error(
            'could not decrypt authenticator secret; was'
            + ' twoFactorAuth.authenticator.encryptionKey changed?'
            + ` (${e.message})`
        );
    }
}

module.exports = { verifyEncryptionKey, encryptSecret, decryptSecret };

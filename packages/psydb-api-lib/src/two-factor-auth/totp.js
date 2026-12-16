'use strict';
var crypto = require('crypto');

// TOTP as in RFC 6238, with the parameters that all common
// authenticator apps support (SHA1, 6 digits, 30 seconds)
var DIGITS = 6;
var PERIOD = 30;
var ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

var encodeBase32 = (buffer) => {
    var bits = '';
    for (var byte of buffer) {
        bits += byte.toString(2).padStart(8, '0');
    }
    return (bits.match(/.{1,5}/g) || []).map(it => (
        ALPHABET[parseInt(it.padEnd(5, '0'), 2)]
    )).join('');
}

var decodeBase32 = (str) => {
    var bits = '';
    for (var char of str) {
        var ix = ALPHABET.indexOf(char);
        if (ix < 0) {
            throw new Error('invalid base32 character');
        }
        bits += ix.toString(2).padStart(5, '0');
    }
    return Buffer.from(
        (bits.match(/.{8}/g) || []).map(it => parseInt(it, 2))
    );
}

var generateSecret = () => encodeBase32(crypto.randomBytes(20));

var getStep = (now = new Date()) => (
    Math.floor(now.getTime() / 1000 / PERIOD)
);

var generateCode = ({ secret, step = getStep() }) => {
    var counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));

    var hmac = (
        crypto.createHmac('sha1', decodeBase32(secret))
        .update(counter).digest()
    );
    var offset = hmac[hmac.length - 1] & 0x0f;
    var number = hmac.readUInt32BE(offset) & 0x7fffffff;

    return String(number % 10 ** DIGITS).padStart(DIGITS, '0');
}

// returns the matching time step or undefined; tolerates one step
// in both directions since phone clocks might be slightly off
var findMatchingStep = ({ secret, code, now = new Date() }) => {
    if (!/^\d{6}$/.test(code)) {
        return undefined;
    }
    var current = getStep(now);
    return [ current, current - 1, current + 1 ].find(step => (
        crypto.timingSafeEqual(
            Buffer.from(generateCode({ secret, step })),
            Buffer.from(code)
        )
    ));
}

var createURL = ({ secret, issuer, account }) => {
    var label = [ issuer, account ].map(encodeURIComponent).join(':');
    return (
        `otpauth://totp/${label}?secret=${secret}`
        + `&issuer=${encodeURIComponent(issuer)}`
        + `&algorithm=SHA1&digits=${DIGITS}&period=${PERIOD}`
    );
}

module.exports = {
    encodeBase32, decodeBase32,
    generateSecret, getStep, generateCode, findMatchingStep, createURL,
};

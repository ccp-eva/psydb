'use strict';
// Password policy: strength is judged by zxcvbn (see ./zxcvbn-options.js);
// the only hard rule of our own is the bcrypt length limit.
// NOTE: 'same-as-current' is checked in the api, since it needs the hash
// NOTE: this file has no dependencies so that the ui can use it;
// zxcvbn is bound in ./index.js (server side) and loaded lazily in the ui

var DEFAULTS = {
    // NOTE: bcrypt only uses the first 72 bytes of a password
    maxBytes: 72,
    // NOTE: words zxcvbn treats as known to an attacker
    siteWords: [ 'psydb' ],
    // NOTE: zxcvbn score 0-4; 3 means "safely unguessable"
    // (~10^8 guesses or more)
    minScore: 3,
};

// NOTE: personal/site words shorter than this are ignored, e.g. 'Li'
var MIN_USER_INPUT_LENGTH = 3;

var countBytes = (str) => new TextEncoder().encode(str).length;

/**
 * Returns a list of errors; empty when the password is acceptable.
 * Error codes:
 *   - 'too-long': { maxBytes }
 *   - 'too-guessable': { score, minScore }
 *
 * options.score: zxcvbn score of the password;
 *   when omitted 'too-guessable' is not checked (the ui passes it in
 *   once zxcvbn has loaded, the api always computes it)
 */
var checkPasswordStrength = (password, options = {}) => {
    var {
        maxBytes = DEFAULTS.maxBytes,
        minScore = DEFAULTS.minScore,
        score,
    } = options;

    if (typeof password !== 'string') {
        password = '';
    }

    if (countBytes(password) > maxBytes) {
        // NOTE: also keeps overly long input away from zxcvbn
        return [{ code: 'too-long', maxBytes }];
    }

    return checkScore({ score, minScore });
}

var checkScore = ({ score, minScore = DEFAULTS.minScore }) => (
    (typeof score === 'number' && score < minScore)
    ? [{ code: 'too-guessable', score, minScore }]
    : []
);

// NOTE: context: { firstname, lastname, emails }
// emails may be strings or { email } objects
var gatherUserInputs = (context = {}, siteWords = DEFAULTS.siteWords) => {
    var { firstname, lastname, emails = [] } = context;

    var words = [ firstname, lastname, ...siteWords ];
    for (var it of emails) {
        var email = typeof it === 'string' ? it : it?.email;
        if (email) {
            var [ local, domain ] = String(email).split('@');
            words.push(local, ...(local || '').split(/[._+-]/));
            words.push((domain || '').split('.')[0]);
        }
    }

    return [ ...new Set(
        words
        .filter(Boolean)
        .map(it => String(it).normalize('NFKC').toLowerCase())
        .filter(it => it.length >= MIN_USER_INPUT_LENGTH)
    )];
}

module.exports = {
    DEFAULTS,
    checkPasswordStrength,
    checkScore,
    gatherUserInputs,
};

'use strict';
var bcrypt = require('bcryptjs');
var config = require('@mpieva/psydb-api-config');
var { ApiError } = require('@mpieva/psydb-api-lib');
var {
    checkPasswordStrength
} = require('@mpieva/psydb-common-lib/src/password-policy');
// NOTE: the rules without zxcvbn score, i.e. only the length limit
var {
    checkPasswordStrength: checkWithoutScore
} = require('@mpieva/psydb-common-lib/src/password-policy/check');

// NOTE: throws ApiError(400, 'WeakPassword') with { errors } as data;
// personnelRecord gives zxcvbn the users own name/email as known words;
// currentPasswordHash is used to forbid reusing the current password
// NOTE: with config.dangerously_disablePasswordStrengthCheck only the
// bcrypt length limit is checked; meant for development only
var assertPasswordStrength = (bag) => {
    var { password, personnelRecord, currentPasswordHash } = bag;
    var { minScore } = config.passwordPolicy || {};

    if (config.dangerously_disablePasswordStrengthCheck) {
        console.warn(
            'WARNING: password strength check is disabled via'
            + ' dangerously_disablePasswordStrengthCheck'
        );
        throwIfErrors(checkWithoutScore(password));
        return;
    }

    var {
        firstname, lastname, emails
    } = personnelRecord?.gdpr?.state || {};

    var errors = checkPasswordStrength(password, {
        ...(minScore !== undefined && { minScore }),
        context: { firstname, lastname, emails }
    });

    if (
        currentPasswordHash
        && typeof password === 'string'
        && bcrypt.compareSync(password, currentPasswordHash)
    ) {
        errors.push({ code: 'same-as-current' });
    }

    throwIfErrors(errors);
}

var throwIfErrors = (errors) => {
    if (errors.length > 0) {
        throw new ApiError(400, {
            apiStatus: 'WeakPassword',
            data: { errors }
        });
    }
}

module.exports = assertPasswordStrength;

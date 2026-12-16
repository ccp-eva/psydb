'use strict';
var getEnabledMethods = require('./get-enabled-methods');
var { isEnrolled } = require('./authenticator');

// returns which second factor a user has to provide on sign-in:
//     undefined              2fa is disabled
//     'authenticator'        code from authenticator app (or recovery code)
//     'email'                code sent via mail
//     'authenticator-setup'  user has to set up an authenticator first
var getRequiredMethod = async (bag) => {
    var { db, apiConfig, personnelId } = bag;
    var enabled = getEnabledMethods(apiConfig);

    if (enabled.authenticator && await isEnrolled({ db, personnelId })) {
        return 'authenticator';
    }
    if (enabled.email) {
        return 'email';
    }
    if (enabled.authenticator) {
        return 'authenticator-setup';
    }
    return undefined;
}

module.exports = getRequiredMethod;

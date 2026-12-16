'use strict';

// config shape:
//     twoFactorAuth: {
//         email: { isEnabled: true },
//         authenticator: { isEnabled: true },
//     }
// NOTE: older configs only have 'twoFactorAuth.isEnabled'
// which always meant 2fa via email
var getEnabledMethods = (apiConfig) => {
    var { isEnabled, email, authenticator } = apiConfig?.twoFactorAuth || {};

    return {
        email: !!(email?.isEnabled ?? isEnabled),
        authenticator: !!authenticator?.isEnabled,
    };
}

module.exports = getEnabledMethods;

'use strict';

// config shape:
//     twoFactorAuth: {
//         email: { isEnabled: true },
//         authenticator: { isEnabled: true },
//     }
var getEnabledMethods = (apiConfig) => {
    var { email, authenticator } = apiConfig?.twoFactorAuth || {};

    return {
        email: !!email?.isEnabled,
        authenticator: !!authenticator?.isEnabled,
    };
}

module.exports = getEnabledMethods;

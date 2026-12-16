'use strict';

// NOTE: enabled unless explicitly turned off
var areRecoveryCodesEnabled = (apiConfig) => (
    apiConfig?.twoFactorAuth?.authenticator?.enableRecoveryCodes !== false
);

module.exports = areRecoveryCodesEnabled;

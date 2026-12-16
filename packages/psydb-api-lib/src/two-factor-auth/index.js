'use strict';
module.exports = {
    getEnabledMethods: require('./get-enabled-methods'),
    areRecoveryCodesEnabled: require('./are-recovery-codes-enabled'),
    getRequiredMethod: require('./get-required-method'),
    verifyEncryptionKey: (
        require('./secret-encryption').verifyEncryptionKey
    ),
    reserveAttempt: require('./attempts').reserveAttempt,
    clearAttempts: require('./attempts').clearAttempts,

    generateAndSendCode: require('./generate-and-send-code'),
    consumeCode: require('./consume-code'),
    removeCode: require('./remove-code'),

    authenticator: require('./authenticator'),
    totp: require('./totp'),
};

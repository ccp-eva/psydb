export const TwoFactorAuthCodeRequired = 801;
export const TwoFactorAuthCodeMismatch = 803;
export const TwoFactorAuthTooManyAttempts = 804;

export const checkIfAnyTwoFactorStatusCode = (statusCode) => (
    [
        TwoFactorAuthCodeRequired,
        TwoFactorAuthCodeMismatch,
        TwoFactorAuthTooManyAttempts,
    ].includes(statusCode)
);

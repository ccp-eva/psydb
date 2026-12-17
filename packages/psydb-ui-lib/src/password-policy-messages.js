// NOTE: maps error codes of psydb-common-lib/src/password-policy
// (and of the WeakPassword api error) to translated messages
export const translatePasswordPolicyError = (error, translate) => {
    var { code, ...props } = error;
    switch (code) {
        case 'too-long':
            return translate(
                'Password is too long (at most ${maxBytes} characters; umlauts count double).',
                props
            );
        case 'too-guessable':
            return translate(
                'Password is too easy to guess; add a few more uncommon words.'
            );
        case 'same-as-current':
            return translate('New password must differ from the current one.');
        default:
            return translate('Password does not meet the requirements.');
    }
}

export const getWeakPasswordErrors = (err) => {
    var { apiStatus, data } = err?.response?.data || {};
    return (
        apiStatus === 'WeakPassword'
        ? (data?.errors || [])
        : undefined
    );
}

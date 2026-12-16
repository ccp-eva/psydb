import React from 'react';
import { only } from '@mpieva/psydb-core-utils';

import { checkIfAnyTwoFactorStatusCode } from './two-factor-status-helper';

import TwoFactor from './two-factor';
import SignIn from './sign-in';

const PublicLanding = (ps) => {
    var { authResponseStatus } = ps;

    var pass = only({ from: ps, keys: [
        'authCurrentStatus',
        'authResponseStatus',
        'onSuccessfulUpdate',
        'onFailedUpdate',

        // NOTE: for signing in again without leaving the page
        'Layout',
        'initialEmail',
    ]});

    return (
        checkIfAnyTwoFactorStatusCode(authResponseStatus)
        ? <TwoFactor { ...pass } />
        : <SignIn { ...pass } />
    )
}

export default PublicLanding;

import React, { useState, useEffect } from 'react';
import { useI18N } from '@mpieva/psydb-ui-contexts';
import { PublicAgent } from '@mpieva/psydb-ui-request-agents';
import { useWriteRequest } from '@mpieva/psydb-ui-hooks';
import { AsyncButton } from '@mpieva/psydb-ui-layout';
import { AuthenticatorSetup } from '@mpieva/psydb-ui-lib';

import PublicLayout from './public-layout';
import TwoFactorCodeInput from './two-factor-code-input';

const TwoFactor = (ps) => {
    var { Layout = PublicLayout, onSuccessfulUpdate, onFailedUpdate } = ps;
    var [ method, setMethod ] = useState();

    var refreshAuth = () => (
        PublicAgent.get('/api/init-ui')
        .then(onSuccessfulUpdate, onFailedUpdate)
    );

    useEffect(() => {
        PublicAgent.get('/api/two-factor-code/status').then(
            (response) => {
                var { method } = response.data.data;
                // NOTE: no method means that 2fa is not required (anymore)
                return method ? setMethod(method) : refreshAuth();
            },
            onFailedUpdate
        );
    }, []);

    if (!method) {
        return <Layout />;
    }
    if (method === 'authenticator-setup') {
        return <SetupDuringSignIn { ...ps } onFinished={ refreshAuth } />;
    }
    return <TwoFactorCodeInput { ...ps } method={ method } />;
}

const SetupDuringSignIn = (ps) => {
    var {
        Layout = PublicLayout,
        onFinished, onSuccessfulUpdate, onFailedUpdate
    } = ps;
    var [{ translate }] = useI18N();

    var back = useWriteRequest((agent) => (
        agent.post('/api/sign-out')
    ), { onSuccessfulUpdate, onFailedUpdate });

    return (
        <Layout>
            <header><b>
                { translate('Two-Factor-Authentication Required') }
            </b></header>
            <p>{ translate('You need to set up an authenticator app to sign in.') }</p>
            <AuthenticatorSetup
                axios={ PublicAgent }
                onFinished={ onFinished }
                renderedBackButton={(
                    <AsyncButton { ...back.passthrough } variant='secondary'>
                        { translate('Back') }
                    </AsyncButton>
                )}
            />
        </Layout>
    );
}

export default TwoFactor;

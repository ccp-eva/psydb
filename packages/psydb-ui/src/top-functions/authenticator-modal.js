import React, { useState, useContext } from 'react';
import { AgentContext, useI18N, useUIConfig } from '@mpieva/psydb-ui-contexts';
import { useFetch } from '@mpieva/psydb-ui-hooks';
import {
    WithDefaultModal, Button, Alert, LoadingIndicator
} from '@mpieva/psydb-ui-layout';
import {
    AuthenticatorSetup,
    PasswordConfirmForm,
    getAuthenticatorErrorText,
} from '@mpieva/psydb-ui-lib';

const AuthenticatorModalBody = (ps) => {
    var { onHide } = ps;

    var [{ translate }] = useI18N();
    var config = useUIConfig();
    var { enableRecoveryCodes } = config.twoFactorAuth.authenticator;
    var axios = useContext(AgentContext).getAxios();
    var [ view, setView ] = useState('status');
    var [ error, setError ] = useState();

    var [ didFetch, fetched ] = useFetch(() => (
        axios.get('/api/two-factor-authenticator/status')
    ), []);

    if (!didFetch) {
        return <LoadingIndicator size='lg' />;
    }
    if (fetched.didReject) {
        return (
            <Alert variant='danger'>
                { translate('Something went wrong. Please try again.') }
            </Alert>
        );
    }

    if (view === 'setup') {
        return (
            <AuthenticatorSetup
                axios={ axios }
                requirePassword
                onFinished={ () => (
                    enableRecoveryCodes ? onHide() : setView('done')
                )}
            />
        );
    }

    if (view === 'done') {
        return (
            <>
                <Alert variant='success'>
                    { translate('Authenticator is set up!') }
                </Alert>
                <Button onClick={ onHide }>{ translate('Close') }</Button>
            </>
        );
    }

    if (view === 'remove') {
        var handleRemove = ({ password }) => (
            axios.post(
                '/api/two-factor-authenticator/remove', { password },
                { disableErrorModal: true }
            ).then(
                () => onHide(),
                (e) => setError(getAuthenticatorErrorText(e))
            )
        );
        return (
            <>
                <p>{ translate(
                    config.twoFactorAuth.email.isEnabled
                    ? 'After removing the authenticator you will receive codes via e-mail again.'
                    : 'After removing the authenticator you have to set up a new one on your next sign-in.'
                )}</p>
                { error && (
                    <Alert variant='danger'>{ translate(error) }</Alert>
                )}
                <PasswordConfirmForm
                    onSubmit={ handleRemove }
                    buttonLabel={ translate('Remove Authenticator') }
                    variant='danger'
                />
            </>
        );
    }

    var { isEnrolled, remainingRecoveryCodes } = fetched.data;
    if (!isEnrolled) {
        return (
            <>
                <p>{ translate('You have not set up an authenticator app yet. Once set up, you use its codes to sign in.') }</p>
                <Button onClick={ () => setView('setup') }>
                    { translate('Set Up Authenticator') }
                </Button>
            </>
        );
    }
    return (
        <>
            <Alert variant='success'>
                { translate('Authenticator is set up!') }
            </Alert>
            { enableRecoveryCodes && (
                <p>
                    { translate('Remaining recovery codes') }:
                    {' '}
                    <b>{ remainingRecoveryCodes }</b>
                </p>
            )}
            <div className='d-flex'>
                <Button onClick={ () => setView('setup') }>
                    { translate('Replace Authenticator') }
                </Button>
                <Button
                    className='ml-3'
                    variant='outline-danger'
                    onClick={ () => setView('remove') }
                >
                    { translate('Remove Authenticator') }
                </Button>
            </div>
        </>
    );
}

export const AuthenticatorModal = WithDefaultModal({
    title: 'Authenticator App',
    size: 'md',
    Body: AuthenticatorModalBody,
});

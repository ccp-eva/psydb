import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';

import { useI18N } from '@mpieva/psydb-ui-contexts';
import { Alert, Button, AsyncButton } from '@mpieva/psydb-ui-layout';
import { DefaultForm, Fields } from './formik';

// used in account functions as well as during sign-in, where there is
// only the public agent; therefore the axios instance is passed in
export const AuthenticatorSetup = (ps) => {
    var {
        axios, requirePassword = false, onFinished,
        renderedBackButton,
    } = ps;

    var [{ translate }] = useI18N();
    var [ setupData, setSetupData ] = useState();
    var [ recoveryCodes, setRecoveryCodes ] = useState();
    var [ error, setError ] = useState();

    var post = (url, payload, onSuccess) => {
        setError(undefined);
        return axios.post(url, payload, { disableErrorModal: true }).then(
            (response) => onSuccess(response.data.data),
            (e) => setError(getAuthenticatorErrorText(e))
        );
    }

    var start = ({ password } = {}) => post(
        '/api/two-factor-authenticator/setup',
        requirePassword ? { password } : {},
        setSetupData
    );
    var confirm = ({ code }) => post(
        '/api/two-factor-authenticator/confirm', { code },
        ({ recoveryCodes }) => (
            // NOTE: empty when recovery codes are disabled in the config
            recoveryCodes.length > 0
            ? setRecoveryCodes(recoveryCodes)
            : onFinished()
        )
    );

    useEffect(() => {
        if (!requirePassword) {
            start();
        }
    }, []);

    var renderedError = error && (
        <Alert variant='danger'>{ translate(error) }</Alert>
    );

    if (recoveryCodes) {
        return (
            <RecoveryCodes codes={ recoveryCodes } onFinished={ onFinished } />
        );
    }

    if (!setupData) {
        return (
            <>
                { renderedError }
                { requirePassword && (
                    <PasswordConfirmForm
                        onSubmit={ start }
                        buttonLabel={ translate('Next') }
                    />
                )}
                { renderedBackButton }
            </>
        );
    }

    return (
        <>
            <p>{ translate('Scan this QR code with your authenticator app, then enter the code shown in the app.') }</p>
            <div className='d-flex justify-content-center mb-3'>
                <div className='p-3 bg-white border'>
                    <QRCodeSVG value={ setupData.url } size={ 180 } />
                </div>
            </div>
            <p>
                { translate('Or enter this key manually:') }
                <br />
                <code className='user-select-all' style={{
                    wordBreak: 'break-all'
                }}>
                    { setupData.secret.match(/.{1,4}/g).join(' ') }
                </code>
            </p>
            { renderedError }
            <DefaultForm initialValues={{ code: '' }} onSubmit={ confirm }>
                {(formikProps) => (
                    <>
                        <Fields.SaneString
                            label={ translate('Code') }
                            dataXPath='$.code'
                            required
                        />
                        <div className='d-flex justify-content-between'>
                            { renderedBackButton }
                            <AsyncButton
                                type='submit'
                                isTransmitting={ formikProps.isSubmitting }
                            >
                                { translate('Confirm') }
                            </AsyncButton>
                        </div>
                    </>
                )}
            </DefaultForm>
        </>
    );
}

export const PasswordConfirmForm = (ps) => {
    var { onSubmit, buttonLabel, variant } = ps;
    var [{ translate }] = useI18N();

    return (
        <DefaultForm initialValues={{ password: '' }} onSubmit={ onSubmit }>
            {(formikProps) => (
                <>
                    <Fields.Password
                        label={ translate('Current Password') }
                        dataXPath='$.password'
                        required
                    />
                    <AsyncButton
                        type='submit'
                        variant={ variant }
                        isTransmitting={ formikProps.isSubmitting }
                    >
                        { buttonLabel }
                    </AsyncButton>
                </>
            )}
        </DefaultForm>
    );
}

export const getAuthenticatorErrorText = (e) => {
    var { status, data } = e.response || {};
    if (data?.apiStatus === 'PasswordMismatch') {
        return 'Current password is invalid!';
    }
    if (status === 803 || data?.apiStatus === 'InvalidRequestSchema') {
        return 'Invalid Code!';
    }
    if (status === 804) {
        return 'Too many attempts! Please try again in 15 minutes.';
    }
    return 'Something went wrong. Please try again.';
}

const RecoveryCodes = (ps) => {
    var { codes, onFinished } = ps;
    var [{ translate }] = useI18N();

    return (
        <>
            <Alert variant='success'>
                { translate('Authenticator is set up!') }
            </Alert>
            <p>
                <b>{ translate('Recovery Codes') }</b>
                <br />
                { translate('Keep these codes in a safe place. Each of them works once if you lose access to your authenticator. They are not shown again.') }
            </p>
            <pre className='p-3 bg-white border user-select-all'>
                { codes.join('\n') }
            </pre>
            <Button onClick={ () => onFinished() }>
                { translate('I have saved the codes') }
            </Button>
        </>
    );
}

import React, { useState } from 'react';
import { only } from '@mpieva/psydb-core-utils';
import { inlineText } from '@mpieva/psydb-common-lib';
import { demuxed } from '@mpieva/psydb-ui-utils';
import { useUIConfig, useI18N } from '@mpieva/psydb-ui-contexts';
import { useWriteRequest, useModalReducer } from '@mpieva/psydb-ui-hooks';

import { 
    AsyncButton,
    Button,
    SmallFormFooter,
    WithDefaultModal
} from '@mpieva/psydb-ui-layout';

import { DefaultForm, Fields } from '@mpieva/psydb-ui-lib';

import PublicLayout from './public-layout';
import {
    TwoFactorAuthCodeMismatch,
    TwoFactorAuthTooManyAttempts,
} from './two-factor-status-helper';

const TwoFactorCodeInput = (ps) => {
    var {
        Layout = PublicLayout,
        method,
        authResponseStatus,
        onSuccessfulUpdate, onFailedUpdate,
    } = ps;

    var triggerBag = only({ from: ps, keys: [
        'onSuccessfulUpdate', 'onFailedUpdate'
    ]});

    var config = useUIConfig();
    var [{ translate }] = useI18N(); 
    
    var match = useWriteRequest((agent, formData) => {
        return agent.post('/api/two-factor-code/match', formData)
    }, { ...triggerBag });

    var back = useWriteRequest((agent, formData) => {
        return agent.post('/api/sign-out', formData)
    }, { ...triggerBag });

    var error = {
        [TwoFactorAuthCodeMismatch]: 'Invalid Code!',
        [TwoFactorAuthTooManyAttempts]: (
            'Too many attempts! Please try again in 15 minutes.'
        ),
    }[authResponseStatus];
    var initialValues = {
        twoFactorCode: '',
    }

    var renderedFooter = (
        <>
            <SmallFormFooter>
                { method === 'email' && (
                    <div className='pb-2'>
                        <TwoFactorCodeResender />
                    </div>
                )}
                { error && (
                    <b className='text-danger'>
                        { translate(error) }
                    </b>
                )}
            </SmallFormFooter>
            
            <SmallFormFooter extraClassName='pt-3 mt-3 border-top'>
                <AsyncButton type='submit' { ...match.passthrough }>
                    { translate('Next') }
                </AsyncButton>
                <AsyncButton { ...back.passthrough } variant='secondary'>
                    { translate('Back') }
                </AsyncButton>
            </SmallFormFooter>
        </>
    );

    return (
        <Layout>
            <DefaultForm
                useAjvAsync
                ajvErrorInstancePathPrefix = ''
                initialValues={ initialValues }
                onSubmit={ match.exec }
            >
                {(formikProps) => (
                    <>
                        <InfoText method={ method } />
                        
                        <Fields.SaneString
                            label={ translate('Code') }
                            dataXPath='$.twoFactorCode'
                            formGroupClassName='m-0'
                        />
                        
                        { renderedFooter }
                    </>
                )}
            </DefaultForm>
        </Layout>
    )
}

const InfoText = ({ method }) => {
    var [{ translate }] = useI18N(); 
    var config = useUIConfig();
    var { enableRecoveryCodes } = config.twoFactorAuth.authenticator;

    return (
        <>
            <header><b>
                { translate('Two-Factor-Authentication Required') }
            </b></header>
            <p>{ translate(
                method === 'authenticator'
                ? (
                    enableRecoveryCodes
                    ? inlineText`
                        Please enter the code from your authenticator app
                        or one of your recovery codes.
                    `
                    : inlineText`
                        Please enter the code from your authenticator app.
                        If you lost access to it, please contact
                        an administrator.
                    `
                )
                : inlineText`
                    You should have received an e-mail containing a code,
                    please enter it here.
                `
            ) }</p>
        </>
    )
}

const TwoFactorCodeResender = () => {
    var [{ translate }] = useI18N(); 
    var modal = useModalReducer();

    var resend = useWriteRequest((agent) => {
        return agent.post('/api/two-factor-code/resend')
    });

    return (
        <>
            <TwoFactorCodeResenderModal { ...modal.passthrough } />
            <small
                role='button'
                className='text-primary'
                onClick={ () => demuxed([
                    resend.exec,
                    modal.handleShow
                ])() }
            >
                { translate('Send New Code')}
            </small>
        </>
    )
}

const TwoFactorCodeResenderModalBody = (ps) => {
    var { onHide } = ps;
    var [{ translate }] = useI18N(); 

    return (
        <div>
            <div>
                { translate('A new code was send to your e-mail. Please also check the junk folder.') }
            </div>
            <hr />
            <SmallFormFooter>
                <Button bsStyle='primary' onClick={() => onHide() }>
                    { translate('Close') }
                </Button>
            </SmallFormFooter>
        </div>
    )
}

const TwoFactorCodeResenderModal = WithDefaultModal({
    title: 'New Code Sent',
    // NOTE: needs to be above the sign-in-again modal
    className: 'new-code-sent-modal',
    backdropClassName: 'new-code-sent-modal-backdrop',
    Body: TwoFactorCodeResenderModalBody,
})

export default TwoFactorCodeInput

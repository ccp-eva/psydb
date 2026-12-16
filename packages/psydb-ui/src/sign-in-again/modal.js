import React, { useState } from 'react';

import { AgentContext, useI18N, useSelf } from '@mpieva/psydb-ui-contexts';
import { PublicAgent } from '@mpieva/psydb-ui-request-agents';
import { Button, WithDefaultModal } from '@mpieva/psydb-ui-layout';
import { Landing } from '@mpieva/psydb-ui-public-landing';

const SignInAgainModalBody = (ps) => {
    var { modalPayloadData, onSignedIn, onHide } = ps;

    var [{ translate }] = useI18N();
    var { record, setSelf } = useSelf();

    // NOTE: when just 2fa is missing we can skip the password;
    // 401 would be shown as wrong password
    var [ authResponseStatus, setAuthResponseStatus ] = useState(
        modalPayloadData.status === 401 ? undefined : modalPayloadData.status
    );

    var handleFailed = (error) => {
        setAuthResponseStatus(error.response?.status);
    };

    var handleSuccessful = (response) => {
        var data = response?.data?.data;
        if (!data?.record && !data?.authStatusCode) {
            // NOTE: "back" button of 2fa, which does a sign-out
            setAuthResponseStatus(undefined);
            return;
        }

        // NOTE: permissions might have changed in the meantime,
        // and the sign-in response does not include them
        return PublicAgent.get('/api/init-ui').then((response) => {
            var { authStatusCode, self: nextSelf } = response.data.data;
            if (authStatusCode !== 200) {
                setAuthResponseStatus(authStatusCode);
                return;
            }
            if (String(nextSelf.record._id) !== String(record._id)) {
                // NOTE: somebody else signed in; they must neither see the
                // data of the previous user nor send their requests
                window.location.reload();
                return;
            }
            setSelf(nextSelf);
            onSignedIn();
        }, handleFailed);
    };

    return (
        <AgentContext.Provider value={ PublicAgent }>
            <p>{ translate('Your session has ended. After signing in you can continue where you left off.') }</p>
            <Landing
                Layout={ React.Fragment }
                initialEmail={ getPrimaryEmail(record) }
                authResponseStatus={ authResponseStatus }
                onSuccessfulUpdate={ handleSuccessful }
                onFailedUpdate={ handleFailed }
            />
            <div className='mt-3 pt-3 border-top d-flex justify-content-end'>
                <Button size='sm' variant='link' onClick={ onHide }>
                    { translate('Not Now') }
                </Button>
            </div>
        </AgentContext.Provider>
    );
}

const getPrimaryEmail = (record) => (
    record.gdpr?.state?.emails?.find(it => it.isPrimary)?.email
);

export const SignInAgainModal = WithDefaultModal({
    title: 'Please Sign In Again',
    size: 'md',
    className: 'sign-in-again-modal',
    backdropClassName: 'sign-in-again-modal-backdrop',
    // NOTE: prevents closing it by accident
    backdrop: 'static',
    keyboard: false,
    Body: SignInAgainModalBody,
});

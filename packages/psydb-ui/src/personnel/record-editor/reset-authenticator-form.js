import React, { useState } from 'react';

import { useI18N } from '@mpieva/psydb-ui-contexts';
import { useSend, useRevision } from '@mpieva/psydb-ui-hooks';
import { Alert, AsyncButton } from '@mpieva/psydb-ui-layout';
import { FormBox } from '@mpieva/psydb-ui-lib';
import { useAuthenticatorStatus } from '../use-authenticator-status';

export const ResetAuthenticatorForm = (ps) => {
    var { id } = ps;

    var [{ translate }] = useI18N();
    var [ wasSuccessful, setSuccessful ] = useState(false);

    var revision = useRevision();
    var { isEnrolled } = useAuthenticatorStatus({
        id, revision: revision.value
    });

    var send = useSend(() => ({
        type: 'reset-personnel-authenticator',
        payload: { id }
    }), { onSuccessfulUpdate: () => {
        setSuccessful(true);
        revision.up();
    }});

    var handleClick = () => {
        if (window.confirm(translate('Really reset the authenticator?'))) {
            return send.exec();
        }
    }

    return (
        <FormBox title={ translate('Reset Authenticator') }>
            <p>{ translate('Use this if the staff member can no longer sign in with their authenticator.') }</p>
            { wasSuccessful && (
                <Alert variant='success'>
                    { translate('Authenticator was reset!') }
                </Alert>
            )}
            { isEnrolled === false && !wasSuccessful && (
                <p className='text-muted'>
                    { translate('No authenticator is registered for this staff member.') }
                </p>
            )}
            <AsyncButton
                disabled={ isEnrolled === false }
                variant='danger'
                isTransmitting={ send.isTransmitting }
                onClick={ handleClick }
            >
                { translate('Reset Authenticator') }
            </AsyncButton>
        </FormBox>
    );
}

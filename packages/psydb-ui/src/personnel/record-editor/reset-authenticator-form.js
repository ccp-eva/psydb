import React, { useState } from 'react';

import { useI18N } from '@mpieva/psydb-ui-contexts';
import { useSend } from '@mpieva/psydb-ui-hooks';
import { Alert, AsyncButton } from '@mpieva/psydb-ui-layout';
import { FormBox } from '@mpieva/psydb-ui-lib';

export const ResetAuthenticatorForm = (ps) => {
    var { id } = ps;

    var [{ translate }] = useI18N();
    var [ wasSuccessful, setSuccessful ] = useState(false);

    var send = useSend(() => ({
        type: 'reset-personnel-authenticator',
        payload: { id }
    }), { onSuccessfulUpdate: () => setSuccessful(true) });

    var handleClick = () => {
        if (window.confirm(translate('Really reset the authenticator?'))) {
            return send.exec();
        }
    }

    return (
        <FormBox title={ translate('Reset Authenticator') }>
            <p>{ translate('Use this if the staff member lost access to their authenticator app and recovery codes.') }</p>
            { wasSuccessful && (
                <Alert variant='success'>
                    { translate('Authenticator was reset!') }
                </Alert>
            )}
            <AsyncButton
                variant='danger'
                isTransmitting={ send.isTransmitting }
                onClick={ handleClick }
            >
                { translate('Reset Authenticator') }
            </AsyncButton>
        </FormBox>
    );
}

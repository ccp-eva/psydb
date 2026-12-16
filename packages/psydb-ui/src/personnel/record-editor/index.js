import React from 'react';
import { useI18N, useUIConfig } from '@mpieva/psydb-ui-contexts';
import { usePermissions } from '@mpieva/psydb-ui-hooks';
import { withRecordEditor, FormBox } from '@mpieva/psydb-ui-lib';
import { EditorMainForm } from './editor-main-form';
import { PasswordForm } from './password-form';
import { ResetAuthenticatorForm } from './reset-authenticator-form';

const EditForm = (ps) => {
    var { fetched } = ps;
    var { record } = fetched;

    var [{ translate }] = useI18N();
    var permissions = usePermissions();
    var config = useUIConfig();
    
    var isAnonymized = record.gdpr?.state === '[[REDACTED]]';
    var isHidden = record.scientific.state.systemPermissions.isHidden;
    // NOTE: api rejects these for root accounts as well
    var canEditCredentials = (
        !isAnonymized
        && permissions.hasFlag('canSetPersonnelPassword')
        && (
            permissions.isRoot()
            || !record.scientific.state.hasRootAccess
        )
    );
    return (
        <>
            <FormBox
                title={ translate('Edit Staff Member') }
                isRecordHidden={ isHidden }
            >
                <EditorMainForm { ...ps } isAnonymized={ isAnonymized } />
            </FormBox>
            { canEditCredentials && (
                <div className='mt-3'>
                    <PasswordForm { ...ps } />
                </div>
            )}
            {(
                canEditCredentials
                && config.twoFactorAuth?.authenticator?.isEnabled
            ) && (
                <div className='mt-3'>
                    <ResetAuthenticatorForm { ...ps } />
                </div>
            )}
        </>
    )
}

export const RecordEditor = withRecordEditor({
    EditForm,
    shouldFetchSchema: false,
    shouldFetchCRTSettings: false
});


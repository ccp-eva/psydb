import React from 'react';
import { only } from '@mpieva/psydb-core-utils';
import { useI18N, useSelf } from '@mpieva/psydb-ui-contexts';
import { usePermissions, useSendPatch } from '@mpieva/psydb-ui-hooks';
import { Button } from '@mpieva/psydb-ui-layout';

import {
    DefaultForm,
    Fields,
    FormBox,
    withRecordEditor
} from '@mpieva/psydb-ui-lib';

import MainForm from '../main-form';

export const EditorMainForm = (ps) => {
    var {
        collection, id, fetched, isAnonymized,
        onSuccessfulUpdate,
    } = ps;

    var { record, schema, related } = fetched;
    
    var [{ translate }] = useI18N();
    var permissions = usePermissions();
    var self = useSelf();
    var isSelf = String(self.record._id) === String(record._id);

    var send = useSendPatch({
        collection,
        record,
        subChannels: [ 'gdpr', 'scientific' ],
        onSuccessfulUpdate
    });

    var initialValues = only({
        from: {
            gdpr: record.gdpr.state,
            scientific: record.scientific.state,
        },
        paths: [
            'gdpr.firstname',
            'gdpr.lastname',
            'gdpr.emails',
            'gdpr.phones',
            'gdpr.description',
            'scientific.researchGroupSettings',
            'scientific.systemPermissions',
            ...(permissions.hasFlag('canAllowLogin') ? [
                    'scientific.canLogIn',
            ] : []),
            ...(permissions.isRoot() ? [
                'scientific.hasRootAccess',
            ] : []),
        ]
    })

    return (
        <MainForm.Component
            title={ translate('Edit Staff Member') }
            initialValues={ initialValues }
            related={ related }
            permissions={ permissions }
            isAnonymized={ isAnonymized }
            isSelf={ isSelf }
            canEditCredentials={(
                isSelf || permissions.isRoot()
                || !record.scientific.state.hasRootAccess
            )}
            { ...send.passthrough }
        />
    );
}


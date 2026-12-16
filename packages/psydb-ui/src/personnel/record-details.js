import React from 'react';
import { useRouteMatch, useParams } from 'react-router-dom';

import { urlUp as up } from '@mpieva/psydb-ui-utils';
import { useI18N } from '@mpieva/psydb-ui-contexts';
import { DetailsBox, LinkButton, Pair } from '@mpieva/psydb-ui-layout';

import { withRecordDetails } from '@mpieva/psydb-ui-lib';
import { Personnel } from '@mpieva/psydb-ui-lib/data-viewers';
import * as Themes from '@mpieva/psydb-ui-lib/data-viewer-themes';

import { PersonnelParticipationList } from './personnel-participation-list';
import { useAuthenticatorStatus } from './use-authenticator-status';

const DetailsBody = (ps) => {
    var {
        fetched,
        permissions
    } = ps;
    
    var { record, related } = fetched;
    
    var [{ translate }] = useI18N();
    var { url } = useRouteMatch();
    var authenticator = useAuthenticatorStatus({ id: record._id });
    
    var isRoot = permissions.isRoot();
    var canEdit = permissions.hasCollectionFlag('personnel', 'write');
    var canViewLogin = permissions.hasFlag('canAllowLogin');
    var canReadParticipation = permissions.hasFlag('canReadParticipation');

    var personnelBag = {
        theme: Themes.HorizontalSplit,
        value: record,
        related
    }

    var isHidden = record.scientific.state.systemPermissions.isHidden;
    //var title = `${crtSettings.label} Datensatz-Details`;
    var title = translate('Staff Member Details');
    return (
        <>
            <DetailsBox
                title={ title }
                editUrl={ `${up(url, 1)}/edit` }
                canEdit= { canEdit }
                isRecordHidden={ isHidden }
            >
                <Personnel { ...personnelBag }>
                    <Personnel.SequenceNumber />
                    <Personnel.ManualImportId />
                    <Personnel.Firstname />
                    <Personnel.Lastname />
                    <Personnel.Emails />
                    <Personnel.Phones />
                    <Personnel.Description />
                    <Personnel.ResearchGroupSettings />
                    <Personnel.SystemPermissions />
                    { (canViewLogin || isRoot || authenticator.canView) && (
                        <hr />
                    )}
                    { canViewLogin && <Personnel.CanLogIn /> }
                    { isRoot && <Personnel.HasRootAccess /> }
                </Personnel>
                { authenticator.canView && (
                    <Pair label={ translate('Authenticator App') }>
                        { authenticator.isEnrolled === undefined ? '-' : (
                            authenticator.isEnrolled
                            ? translate('Registered')
                            : translate('Not registered')
                        )}
                    </Pair>
                )}
            </DetailsBox>

            { canReadParticipation && (
                <div className='border pl-3 bg-light mt-4 mb-4'>
                    <h5 className='d-flex justify-content-between align-items-start'>
                        <span className='d-inline-block pt-3'>
                            { translate('Past Appointments') }
                        </span>
                    </h5>
                    <hr />
                    <div className='pr-3 pb-3'>
                        <PersonnelParticipationList id={ record._id } />
                    </div>
                </div>
            )}
        </>
    )
}

export const RecordDetails = withRecordDetails({
    DetailsBody: DetailsBody,
    shouldFetchCRTSettings: false,
    shouldFetchSchema: false,
});

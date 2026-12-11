import React, { useState } from 'react';

import {
    gatherLocationsFromLabProcedureSettings
} from '@mpieva/psydb-common-lib';

import { useI18N } from '@mpieva/psydb-ui-contexts';
import { useFetchAll } from '@mpieva/psydb-ui-hooks';
import { LoadingIndicator, TabNav } from '@mpieva/psydb-ui-layout';

import LocationCalendarList from './location-calendar-list';
import getLocationIdsEnabledForSubjectTypes from './get-location-ids-enabled-for-subject-types';


const StudyInhouseLocations = (ps) => {
    var {
        variant = 'experiment',
        studyId,
        studyRecordType,

        subjectRecordType,
        // only show locations enabled for all of these subject types
        subjectTypeKeys,
        currentExperimentId,
        currentExperimentType,
        currentSubjectRecord,

        desiredTestInterval,
        testableIntervals,
        ageFrameIntervals,

        activeLocationType,
        onSelectLocationType,

        __useNewCanSelect,
        checkEmptySlotSelectable,
        checkReservationSlotSelectable,
        checkExperimentSlotSelectable,

        onSelectEmptySlot,
        onSelectReservationSlot,
        onSelectExperimentSlot,

        calculateNewExperimentMaxEnd,

        locationCalendarListClassName,

        // used to force reloading the whole component
        revision = 0,

        // used to force update of the calendar
        calendarRevision = 0,
    } = ps;

    var [{ translate }] = useI18N();

    // NOTE: used when the parent does not control the active tab
    var [ localLocationType, setLocalLocationType ] = useState();
    if (!onSelectLocationType) {
        activeLocationType = localLocationType;
        onSelectLocationType = setLocalLocationType;
    }

    var [ didFetch, fetched, isTransmitting ] = useFetchAll((agent) => ({
        customTypes: agent.readCustomRecordTypeMetadata(),
        /*study:  agent.readRecord({
            collection: 'study',
            recordType: studyRecordType,
            id: studyId,
        }),*/
        teams: agent.fetchExperimentOperatorTeamsForStudy({
            studyId,
        }),
        settings: agent.fetchExperimentVariantSettings({
            studyId,
            type: currentExperimentType,
        }),
    }), [
        studyId, studyRecordType, activeLocationType,
        revision, currentExperimentType
    ])

    if (!didFetch || isTransmitting) {
        return (
            <LoadingIndicator size='lg' />
        )
    }

    var customRecordTypeData = fetched.customTypes.data.customRecordTypes;
    //var studyRecord = fetched.study.data.record;
    var teamRecords = fetched.teams.data.records;

    var {
        records: settingRecords,
        ...settingRelated
    } = fetched.settings.data;

    var locations = gatherLocationsFromLabProcedureSettings({
        settingRecords
    });

    var enabledLocationIds = undefined;
    if (subjectTypeKeys && subjectTypeKeys.length > 0) {
        enabledLocationIds = getLocationIdsEnabledForSubjectTypes({
            settingRecords, subjectTypeKeys
        });

        var filtered = {};
        for (var [ type, ids ] of Object.entries(locations)) {
            var enabledIds = ids.filter(id => enabledLocationIds.includes(id));
            if (enabledIds.length > 0) {
                filtered[type] = enabledIds;
            }
        }
        locations = filtered;
    }

    var locationTypeKeys = Object.keys(locations);
    if (locationTypeKeys.length < 1) {
        return (
            <div className='p-3 text-muted'>
                <i>{ translate('No rooms are available for the subject types of this appointment.') }</i>
            </div>
        )
    }

    var tabs = locationTypeKeys.map(type => ({
        key: type,
        label: (
            settingRelated.relatedCustomRecordTypes.location[type]
            .state.label
        )
    }))

    if (!activeLocationType || !locations[activeLocationType]) {
        activeLocationType = locationTypeKeys[0];
    }

    //console.log('L', locationCalendarListClassName);

    return (
        <>
            <TabNav
                items={ tabs }
                activeKey={ activeLocationType }
                onItemClick={ onSelectLocationType }
            />

            <LocationCalendarList { ...({
                variant,
                className: locationCalendarListClassName,
                teamRecords,
                studyId,

                settingRecords,
                settingRelated,
                enabledLocationIds,

                currentExperimentId,
                currentExperimentType,
                subjectRecordType,
                currentSubjectRecord,
                desiredTestInterval,
                testableIntervals,
                ageFrameIntervals,

                locationRecordType: activeLocationType,

                __useNewCanSelect,
                checkEmptySlotSelectable,
                checkReservationSlotSelectable,
                checkExperimentSlotSelectable,

                onSelectEmptySlot,
                onSelectReservationSlot,
                onSelectExperimentSlot,

                calculateNewExperimentMaxEnd,

                revision: calendarRevision,
            })} />
        </>
    )
}

export default StudyInhouseLocations;

import React from 'react';
import { demuxed } from '@mpieva/psydb-ui-utils';
import {
    WithDefaultModal,
    Button,
} from '@mpieva/psydb-ui-layout';

import ReservationFormContainer from './reservation-form-container';
import ExperimentFormContainer from './experiment-form-container';
import SubjectTestabilityWarnings from '../../subject-testability-warnings';

const ConfirmModalBody = (ps) => {
    var {
        show,
        onHide,
        modalPayloadData,

        experimentData,
        studyData,
        subjectData,
        testableIntervals,
        untestableSubjects,

        onSuccessfulUpdate,
    } = ps;

    var FormContainer = (
        modalPayloadData.experimentRecord
        ? ExperimentFormContainer
        : ReservationFormContainer
    );

    var { start, maxEnd } = modalPayloadData;

    return (
        <>
            <SubjectTestabilityWarnings { ...({
                start,
                end: maxEnd,
                testableIntervals,
                untestableSubjects,
            }) } />
            <FormContainer { ...({
                confirmData: modalPayloadData,
                experimentData,
                studyData,
                subjectData,

                onSuccessfulUpdate: demuxed([
                    onHide, onSuccessfulUpdate,
                ]),
            }) } />
        </>
    )
}

const ConfirmModal = WithDefaultModal({
    Body: ConfirmModalBody,

    size: 'md',
    title: 'Reschedule Subject',
    className: '',
    backdropClassName: '',
    bodyClassName: 'bg-light'
});

export default ConfirmModal;

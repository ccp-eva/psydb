import React from 'react';
import intervalfns from '@mpieva/psydb-date-interval-fns';
import { useI18N } from '@mpieva/psydb-ui-contexts';
import { Alert } from '@mpieva/psydb-ui-layout';

const reasonPhrases = {
    missingTestingPermission: 'Missing Testing Permission',
    excludedByParticipation: 'Excluded due to Prior Participation',
    notInAgeRange: 'Not in Age Range',
};

// NOTE: untestableSubjects comes from /subject/possible-test-intervals;
// for subjects that are testable in general we still need to check
// whether the selected slot lies within their testable intervals
const SubjectTestabilityWarnings = (ps) => {
    var {
        start,
        end,
        testableIntervals,
        untestableSubjects = [],
    } = ps;

    var [{ translate }] = useI18N();

    var reasons = [];
    for (var it of untestableSubjects) {
        for (var reason of it.reasons) {
            if (!reasons.includes(reason)) {
                reasons.push(reason);
            }
        }
    }

    var isSlotInTestableIntervals = false;
    if (testableIntervals) {
        var intersections = intervalfns.intersect(
            [{ start, end }],
            testableIntervals
        );
        isSlotInTestableIntervals = intersections.length > 0;
    }

    if (!isSlotInTestableIntervals && !reasons.includes('notInAgeRange')) {
        // NOTE: when all subjects are untestable for other reasons
        // there are no testable intervals to check against
        var hasTestableSubjects = !!testableIntervals;
        if (hasTestableSubjects || reasons.length < 1) {
            reasons.push('notInAgeRange');
        }
    }

    if (reasons.length < 1) {
        return null;
    }

    return (
        <Alert variant='danger'>
            { reasons.map(it => (
                <div key={ it }>
                    <b>{ translate(reasonPhrases[it] || it) }</b>
                </div>
            ))}
        </Alert>
    )
}

export default SubjectTestabilityWarnings;

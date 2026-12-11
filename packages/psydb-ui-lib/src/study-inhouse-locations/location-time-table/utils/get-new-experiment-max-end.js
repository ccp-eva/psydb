// NOTE: reservationRecords and experimentRecords contain the records
// of all locations (and studies) of the calendar page, so we need to
// narrow them down to the selected location
//
// reservation ends are stored either exactly at the slot boundary
// or 1ms before it; both are treated as continuous with a reservation
// starting at that boundary

const toTime = (datelike) => new Date(datelike).getTime();

const getNewExperimentMaxEnd = ({
    start,
    selectedReservationRecord,
    selectedExperimentRecord,
    reservationRecords,
    experimentRecords,
    upperBoundary,
    slotDuration,

    // experiment that is being moved, it does not block itself
    currentExperimentId,
}) => {
    var selectedRecord = selectedExperimentRecord || selectedReservationRecord;
    var { locationId, experimentOperatorTeamId } = selectedRecord.state;

    var startTime = toTime(start);
    var upperBoundaryTime = toTime(upperBoundary);

    var teamReservations = (
        reservationRecords
        .filter(it => (
            it.state.locationId === locationId
            && it.state.experimentOperatorTeamId === experimentOperatorTeamId
            && !it.state.isDeleted
        ))
        .sort((a, b) => (
            toTime(a.state.interval.start) - toTime(b.state.interval.start)
        ))
    );

    // follow the chain of continuous team reservations
    // that covers the selected start
    var maxEndTime = undefined;
    for (var it of teamReservations) {
        var resStart = toTime(it.state.interval.start);
        var resEnd = toTime(it.state.interval.end);

        if (maxEndTime === undefined) {
            var coversStart = resStart <= startTime && startTime < resEnd;
            if (coversStart) {
                maxEndTime = resEnd;
            }
        }
        else if (resStart <= maxEndTime + 1) {
            maxEndTime = Math.max(maxEndTime, resEnd);
        }
        else {
            break;
        }
    }

    if (maxEndTime === undefined) {
        // NOTE: no team reservation covers the start (e.g. the selected
        // experiment slot lost its reservation); allow only one slot
        maxEndTime = startTime + slotDuration - 1;
    }

    maxEndTime = Math.min(maxEndTime, upperBoundaryTime);

    var ignoredExperimentIds = [
        currentExperimentId,
        selectedExperimentRecord?._id
    ].filter(Boolean);

    var nextExperimentStartTime = (
        experimentRecords
        .filter(it => (
            !ignoredExperimentIds.includes(it._id)
            && it.state.locationId === locationId
        ))
        .map(it => toTime(it.state.interval.start))
        .filter(it => it >= startTime)
        .sort((a, b) => a - b)
    )[0];

    if (
        nextExperimentStartTime !== undefined
        && nextExperimentStartTime <= maxEndTime
    ) {
        maxEndTime = nextExperimentStartTime - 1;
    }

    return new Date(maxEndTime + slotDuration);
}

export default getNewExperimentMaxEnd;

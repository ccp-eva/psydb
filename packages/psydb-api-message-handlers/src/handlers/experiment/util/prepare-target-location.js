'use strict';
var { unique } = require('@mpieva/psydb-common-lib');
var { ApiError } = require('@mpieva/psydb-api-lib');

// NOTE: settings of a study may use locations of different types
// (one setting per subject type); the target location has to be enabled
// in the settings of every subject type that is part of the experiment
var prepareTargetLocation = async (context, options) => {
    var {
        db,
        cache,
    } = context;

    var {
        studyId,
        locationId,
        experimentType,
    } = options;

    var { experimentRecord } = cache;

    var settingRecords = await (
        db.collection('experimentVariantSetting').aggregate([
            { $match: {
                type: experimentType,
                studyId,
            }},
            //StripEventsStage()
        ]).toArray()
    );

    var isEnabledIn = (setting) => (
        setting.state.locations.some(it => (
            String(it.locationId) === String(locationId)
        ))
    );

    if (!settingRecords.some(isEnabledIn)) {
        throw new ApiError(400, 'InvalidLocationId');
    }

    var experimentSubjectTypeKeys = unique(
        (experimentRecord?.state.subjectData || []).map(it => it.subjectType)
    );

    // NOTE: subject types without a setting (anymore) cannot be checked
    var conflictingSubjectTypeKeys = experimentSubjectTypeKeys.filter(key => {
        var settings = settingRecords.filter(it => (
            it.state.subjectTypeKey === key
        ));
        return settings.length > 0 && !settings.some(isEnabledIn);
    });

    if (conflictingSubjectTypeKeys.length > 0) {
        throw new ApiError(400, {
            apiStatus: 'LocationNotEnabledForSubjectType',
            data: { locationId, subjectTypeKeys: conflictingSubjectTypeKeys }
        });
    }

    var locationRecord = await (
        db.collection('location').findOne({ _id: locationId })
    );

    if (!locationRecord) {
        throw new ApiError(400, 'InvalidLocationId');
    }

    cache.locationRecord = locationRecord;
}

module.exports = prepareTargetLocation;

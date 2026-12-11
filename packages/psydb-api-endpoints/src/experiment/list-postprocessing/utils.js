'use strict';
var datefns = require('date-fns');
var { keyBy } = require('@mpieva/psydb-core-utils');
var { aggregateToArray } = require('@mpieva/psydb-mongo-adapter');

var augmentEnableFollowUpExperiments = (bag) => {
    var { experimentRecords, studyRecords } = bag;
    
    var studiesById = keyBy({ items: studyRecords, byProp: '_id' });

    for (var it of experimentRecords) {
        var { studyId } = it.state;

        var { enableFollowUpExperiments } = studiesById[studyId].state;
        it._enableFollowUpExperiments = enableFollowUpExperiments;
    }
}

var augmentStudyConsentDocInfo = async (bag) => {
    var { db, experimentRecords, subjectType } = bag;

    var activeStudyConsentForms = await aggregateToArray({ db, studyConsentForm: [
        { $match: {
            'studyId': { $in: experimentRecords.map(it => it.state.studyId) },
            'subjectType': subjectType,
            'state.isEnabled': true,
        }},
        { $project: { '_id': true, 'studyId': true }}
    ]});
    var studyIdsWithActiveConsentForms = new Set(
        activeStudyConsentForms.map(it => String(it.studyId))
    );

    var studyConsentDocs = await aggregateToArray({ db, studyConsentDoc: [
        { $match: {
            'experimentId': { $in: experimentRecords.map(it => it._id) }
        }},
        { $project: {
            '_id': true, 'experimentId': true, 'subjectId': true,
            'state.hasIssue': true
        }}
    ]});

    var studyConsentDocsByKey = keyBy({
        items: studyConsentDocs,
        createKey: (it) => `${it.experimentId}_${it.subjectId}`
    });
    
    for (var er of experimentRecords) {
        var { _id: experimentId, state: { studyId, subjectData }} = er;
        er._studyHasActiveConsentForms = (
            studyIdsWithActiveConsentForms.has(String(studyId))
        );
        for (var sd of subjectData) {
            var { subjectId } = sd;
            var key = `${experimentId}_${subjectId}`;
            var studyConsentDoc = studyConsentDocsByKey[key];

            if (studyConsentDoc) {
                var { _id, state: { hasIssue }} = studyConsentDoc;
                sd._studyConsentDocId = _id;
                sd._studyConsentDocHasIssue = hasIssue;
            }
        }
    }
}

var filterBeforeNoon = (bag) => {
    var { experimentRecords, now } = bag;

    return  experimentRecords.filter(it => {
        var { start } = it.state.interval;
        
        var noonifiedStart = datefns.add(
            datefns.startOfDay(start),
            { hours: 12 }
        );

        return ( noonifiedStart < now )
    })
}

module.exports = {
    augmentEnableFollowUpExperiments,
    augmentStudyConsentDocInfo,
    filterBeforeNoon,
}

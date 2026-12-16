'use strict';
var names = require('../names');

// indexes with fixed collections and keys
var getStaticIndexes = () => [
    // search-subjects-testable/common-helpers/fetch-upcoming-experiment-data
    {
        collection: 'experiment',
        key: { 'state.isPostprocessed': 1 },
        options: { name: names.upcomingPP() },
    },
    // search-subjects-testable/common-helpers/fetch-processed-experiment-data
    {
        collection: 'experiment',
        key: { 'state.interval.start': 1 },
        options: { name: names.intervalStart() },
    },
    {
        collection: 'experiment',
        key: { 'state.locationId': 1, 'state.isPostprocessed': 1 },
        options: { name: names.pastStudyLocationMatch() },
    },
    // psydb-api-lib/src/match-online-participation-csv
    {
        collection: 'subject',
        key: { onlineId: 1 },
        options: { name: names.onlineId() },
    },
    // endpoints/entities/personnel/related-participation
    {
        collection: 'subject',
        key: {
            'scientific.state.internals.participatedInStudies.experimentOperatorIds': 1
        },
        options: { name: names.participatedExperimentOperatorIds() },
    },
    // psydb-api/src/middleware/session-store
    {
        collection: 'personnelSession',
        key: { expiresAt: 1 },
        options: { name: names.expiresAt(), expireAfterSeconds: 0 },
    },
    // psydb-api-lib/src/sessions
    {
        collection: 'personnelSession',
        key: { personnelId: 1 },
        options: { name: names.personnelId() },
    },
];

module.exports = getStaticIndexes;

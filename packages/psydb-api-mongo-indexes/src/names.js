'use strict';
// NOTE: index names are only ever built here; the ones marked "hinted"
// were used via "hint" by queries (currently commented out, see the
// FIXMEs there), and a hinted index that doesnt exist makes the query fail

var names = {
    // generic records (open-channel)
    sequenceNumber: ({ withType }) => (
        withType ? 'type_sequenceNumber_unique' : 'sequenceNumber_unique'
    ),

    // fetch-records-by-filter
    search: ({ withType }) => (
        withType ? 'search_withType' : 'search'
    ),
    count: () => 'count', // hinted
    sort: (path) => `sort_${path}_collated`,

    // search-subjects-testable
    ageFrame: (dobFieldPath) => `ageFrame_${dobFieldPath}`, // hinted
    upcomingPP: () => 'upcomingPP', // hinted
    pastStudyLocationMatch: () => 'pastStudyLocationMatch',
    intervalStart: () => 'intervalStart',

    // sessions
    expiresAt: () => 'expiresAt',
    personnelId: () => 'personnelId',

    // misc
    onlineId: () => 'onlineId',
    participatedExperimentOperatorIds: () => (
        'participatedExperimentOperatorIds'
    ),
}

module.exports = names;

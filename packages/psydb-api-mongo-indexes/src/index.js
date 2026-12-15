'use strict';
// NOTE: all indexes psydb uses are defined here and only created by
// createMissingIndexes(), which runs on api startup (see
// @mpieva/psydb-api-startup-pipeline) and after custom record type
// changes; request handlers never create indexes themselves
var createMissingIndexes = require('./create-missing-indexes');

module.exports = {
    createMissingIndexes,
    getIndexDefinitions: createMissingIndexes.getIndexDefinitions,
    indexNames: require('./names'),
    sortCollation: require('./sort-collation'),
};

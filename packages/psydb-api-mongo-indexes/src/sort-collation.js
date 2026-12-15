'use strict';
// NOTE: sorting only uses an index when the query has the same
// collation as the index, so fetch-records-by-filter uses this too
var sortCollation = {
    locale: 'de@collation=phonebook',
    numericOrdering: true,
};

module.exports = sortCollation;

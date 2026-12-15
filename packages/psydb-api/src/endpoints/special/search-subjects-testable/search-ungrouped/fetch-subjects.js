'use strict';
var debug = require('debug')('psydb:api:endpoints:searchSubjectsUngrouped');

var { ejson, convertPointerToPath } = require('@mpieva/psydb-core-utils');
var { withRetracedErrors } = require('@mpieva/psydb-api-lib');
var { indexNames } = require('@mpieva/psydb-api-mongo-indexes');

var fetchSubjects = async (bag) => {
    var { db, stages, subjectTypeKey, dobFieldPointer } = bag;

    debug('start aggregate');
    var result = await withRetracedErrors(
        db.collection('subject')
        .aggregate(stages, {
            // FIXME: hint disabled; with a hint the query fails when the index
            // doesnt exist (e.g. fixtures restored without indexes); not sure
            // what to do about it, if anything (see @mpieva/psydb-api-mongo-indexes)
            //hint: indexNames.ageFrame(
            //    convertPointerToPath(dobFieldPointer)
            //),
            allowDiskUse: true,
        })
        .toArray()
    );
    debug('end aggregate');

    return result;
}

module.exports = fetchSubjects;

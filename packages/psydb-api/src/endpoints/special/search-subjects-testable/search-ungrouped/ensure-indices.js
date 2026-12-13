'use strict';
var { convertPointerToPath } = require('@mpieva/psydb-core-utils');

var ensureIndices = async (bag) => {
    var { db, subjectTypeKey, dobFieldPointer } = bag;

    var dobFieldPath = convertPointerToPath(dobFieldPointer);
    await db.collection('subject').createIndex({
        [dobFieldPath]: 1
    }, {
        name: `v4_ageFrameIndex_${dobFieldPath}`,
    });
}

module.exports = ensureIndices;

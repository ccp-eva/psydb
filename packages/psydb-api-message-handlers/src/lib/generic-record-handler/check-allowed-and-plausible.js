'use strict';
var ApiError = require('@mpieva/psydb-api-lib/src/api-error');
var { parseRecordMessageType } = require('../generic-record-handler-utils');

// NOTE: theese have no permission flags on their own
// since they are part of a study
var permissionCollections = {
    ageFrame: 'study',
    experimentVariant: 'study',
    experimentOperatorTeam: 'study',
    subjectSelector: 'study',
};

// NOTE: collections without any write flag, e.g. systemRole and researchGroup,
// can only be written by root
var checkAllowedAndPlausible = async ({
    db,
    message,
    permissions,
}) => {
    var { type: messageType, payload } = message;

    var { 
        op, collection, 
        recordType, recordSubType 
    } = parseRecordMessageType(messageType);

    if (!permissions.hasCollectionFlag(
        permissionCollections[collection] || collection, 'write'
    )) {
        throw new ApiError(403);
    }

    if (op === 'create') {
        // no-op
    }
    else if (op === 'patch') {
        var record = await (
            db.collection(collection).findOne({ _id: payload.id })
        );
        if (!record) {
            throw new ApiError(409);
        }
    }
    // TODO: deleteGdpr
    else {
        // unknown op
        throw new ApiError(400); // TODO 
    }
}

module.exports = checkAllowedAndPlausible;

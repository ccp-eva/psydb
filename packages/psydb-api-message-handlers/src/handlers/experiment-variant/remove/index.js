'use strict';
var debug = require('debug')('psydb:api:message-handlers');

var ApiError = require('@mpieva/psydb-api-lib/src/api-error');
var SimpleHandler = require('../../../lib/simple-handler');
var checkForeignIdsExist = require('../../../lib/check-foreign-ids-exist');

var createSchema = require('./schema');

var handler = SimpleHandler({
    messageType: 'experiment-variant/remove',
    createSchema,
});

handler.checkAllowedAndPlausible = async ({
    db,
    permissions,
    message,
    cache
}) => {
    if (!permissions.hasCollectionFlag('study', 'write')) {
        throw new ApiError(403);
    }

    var { id } = message.payload;

    await checkForeignIdsExist(db, {
        'experimentVariant': [ id ]
    });
}

handler.triggerSystemEvents = async ({
    db,
    rohrpost,
    message,
    personnelId,
}) => {
    var { payload } = message;
    var { id } = payload;

    await db.collection('experimentVariantSetting').deleteMany({
        experimentVariantId: id
    });
    await db.collection('experimentVariant').deleteOne({ _id: id });
}

module.exports = handler;

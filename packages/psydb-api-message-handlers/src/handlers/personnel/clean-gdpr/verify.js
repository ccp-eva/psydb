'use strict';
var { ApiError, compose } = require('@mpieva/psydb-api-lib');
var { verifyOneRecord } = require('@mpieva/psydb-api-message-handler-lib');
var isProtectedRootAccount = require('../../../lib/is-protected-root-account');


var compose_verifyAllowedAndPlausible = () => compose([
    verifyGeneralPermissions,
    verifyRecord,
    verifyRecordAccess,
]);

var verifyGeneralPermissions = async (context, next) => {
    var { message, permissions } = context;

    // XXX: add canRemovePersonnel flag
    if (!permissions.hasCollectionFlag('personnel', 'write')) {
        throw new ApiError(403);
    }

    await next();
}

var verifyRecord = verifyOneRecord({
    collection: 'personnel',
    by: '/payload/_id',
    cache: true
});

var verifyRecordAccess = async (context, next) => {
    var { db, cache, permissions } = context;
    var { personnel: record } = cache.get();

    var ok = permissions.hasRecordAccess({
        record, collection: 'personnel', level: 'write' // XXX
    });

    if (!ok || isProtectedRootAccount({ record, permissions })) {
        throw new ApiError(403)
    }
    
    await next();
}

module.exports = {
    verifyAllowedAndPlausible: compose_verifyAllowedAndPlausible()
}

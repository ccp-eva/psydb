'use strict';
var { ObjectId } = require('mongodb');
var { ApiError, ResponseBody, twoFactorAuth } = require('@mpieva/psydb-api-lib');

// NOTE: same permission as resetting the authenticator
// see message handler reset-personnel-authenticator
var authenticatorStatus = async (context, next) => {
    var { db, permissions, params } = context;

    if (!permissions.hasFlag('canSetPersonnelPassword')) {
        throw new ApiError(403);
    }
    if (!/^[0-9a-f]{24}$/i.test(params.id)) {
        throw new ApiError(400);
    }

    var personnelId = new ObjectId(params.id);
    var record = await db.collection('personnel').findOne(
        { _id: personnelId }, { projection: { _id: true }}
    );
    if (!record) {
        throw new ApiError(404);
    }

    var isEnrolled = await twoFactorAuth.authenticator.isEnrolled({
        db, personnelId
    });

    context.body = ResponseBody({ data: { isEnrolled }});
    await next();
}

module.exports = authenticatorStatus;

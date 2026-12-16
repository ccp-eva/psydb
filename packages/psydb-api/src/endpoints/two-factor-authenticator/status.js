'use strict';
var { ResponseBody, twoFactorAuth } = require('@mpieva/psydb-api-lib');
var { verifyAccess } = require('./lib');

var status = async (context, next) => {
    var { db, session: { personnelId }} = context;
    await verifyAccess(context);

    context.body = ResponseBody({
        data: await twoFactorAuth.authenticator.getStatus({ db, personnelId })
    });
    await next();
}

module.exports = status;

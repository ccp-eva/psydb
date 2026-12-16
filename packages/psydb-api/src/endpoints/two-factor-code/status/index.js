'use strict';
var { ResponseBody, twoFactorAuth } = require('@mpieva/psydb-api-lib');
var { fetchSelfFromSession } = require('../lib');

// tells the ui which kind of code it has to ask for
var status = async (context, next) => {
    var { db, session, apiConfig } = context;
    var { personnelId } = session;

    await fetchSelfFromSession(context);

    var method = (
        session.hasFinishedTwoFactorAuth
        ? undefined
        : await twoFactorAuth.getRequiredMethod({ db, apiConfig, personnelId })
    );

    context.body = ResponseBody({ data: { method: method || null }});
    await next();
}

module.exports = status;

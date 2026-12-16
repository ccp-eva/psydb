'use strict';
var {
    twoFactorAuth,
} = require('@mpieva/psydb-api-lib');

var signOut = async (context, next) => {
    var { db, session } = context;
    var { personnelId, hasFinishedTwoFactorAuth } = session || {};
    // NOTE: when finished the code was already used; a code that exists
    // then belongs to another session that is just signing in
    if (personnelId && !hasFinishedTwoFactorAuth) {
        await twoFactorAuth.removeCode({ db, personnelId });
    }
    
    context.session = null;
    context.body = { data: {}};

    await next();
}

module.exports = signOut;

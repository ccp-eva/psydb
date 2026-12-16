'use strict';
module.exports = {
    publicInitUI: require('./public-init-ui'),
    publicSignIn: require('./public-sign-in'),
    publicSignOut: require('./public-sign-out'),
    event: require('./event'),
    self: require('./self'),
    metadata: require('./metadata'),
    read: require('./read'),
    searchInField: require('./search-in-field'),
    search: require('./search'),
    searchExport: require('./search-export'),
    extendedSearch: require('./extended-search'),
    extendedSearchExport: require('./extended-search-export'),

    special: require('./special'),
    channelHistory: require('./channel-history'),

    customRecordType: require('./entities/custom-record-type'),
    //csvImport: require('./entities/csv-import'),

    researchGroup: require('./entities/research-group'),
    opsTeam: require('./entities/ops-team'),
    //subject: require('./entities/subject'),
    location: require('./entities/location'),
    personnel: require('./entities/personnel'),
    
    

    statistics: require('./statistics'),
    audit: require('./audit'),
    twoFactorCode: require('./two-factor-code'),
    twoFactorAuthenticator: require('./two-factor-authenticator'),

    // XXX
    temp_fixesChecker: require('./temp_fixesChecker'),
};

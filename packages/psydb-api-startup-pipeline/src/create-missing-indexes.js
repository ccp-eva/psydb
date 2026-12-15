'use strict';
var log = require('./log');

// NOTE: the index definitions are passed in by the api
// (@mpieva/psydb-api-mongo-indexes) so this package stays generic
var createMissingIndexes = async (context) => {
    var { db, createMissingIndexes: create } = context;

    log.info('creating missing indexes ...');
    await create({ db, log });
    log.info('... indexes done');
}

module.exports = createMissingIndexes;

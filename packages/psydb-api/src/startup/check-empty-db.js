'use strict';
var log = require('./log');
var listUserCollections = require('./list-user-collections');

var checkEmptyDB = async (context) => {
    var { db } = context;

    var collections = await listUserCollections(db);
    if (collections.length === 0) {
        throw new Error(
            `database "${db.databaseName}" is empty; refusing to start. `
            + 'Initialize it first, e.g. with '
            + '"./restore-dump.sh ./mongodb-dumps/init-minimal" '
            + '(see docs/02_deployment.md)'
        );
    }

    log.info(
        `database "${db.databaseName}" has ${collections.length} collections`
    );
}

module.exports = checkEmptyDB;

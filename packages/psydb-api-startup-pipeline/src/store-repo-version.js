'use strict';
var log = require('./log');
var { VERSION_COLLECTION } = require('./compare-psydb-version');

// sets the stored version to the version of the running code after
// all migrations succeeded (also when there was nothing to migrate)
var storeRepoVersion = async (context) => {
    var { db, maybeNeedsMigration, storedVersion, repoVersion, versionDocId } = context;
    if (!maybeNeedsMigration || storedVersion === repoVersion) {
        return;
    }

    await db.collection(VERSION_COLLECTION).updateOne(
        { _id: versionDocId },
        { $set: { current: repoVersion, previous: storedVersion }}
    );
    context.storedVersion = repoVersion;
    log.info(`database version set to ${repoVersion}`);
}

module.exports = storeRepoVersion;

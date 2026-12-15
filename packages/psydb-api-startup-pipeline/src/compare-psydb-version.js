'use strict';
var semver = require('semver');
var { ObjectId } = require('mongodb');

var log = require('./log');
var getRepoVersion = require('./get-repo-version');

var VERSION_COLLECTION = '__psydb_version';
// NOTE: databases that existed before versioning was introduced
// get this version, so that all registered migrations run for them
var UNVERSIONED = '0.0.0';

// sets context.repoVersion, context.storedVersion, context.versionDocId;
// in production mode refuses invalid versions and downgrades, in
// development mode only warns as the checkout is usually ahead of its
// latest tag
var comparePsyDBVersion = async (context) => {
    var { db, mode } = context;
    var isProduction = mode === 'production';

    var repoVersion = getRepoVersion();
    var isRepoVersionValid = !!repoVersion && !!semver.valid(repoVersion);
    if (!isRepoVersionValid && isProduction) {
        throw new Error(
            `could not determine a valid psydb version (got "${repoVersion}"); `
            + 'set PSYDB_VERSION or run from a git checkout with tags'
        );
    }

    var collection = db.collection(VERSION_COLLECTION);
    var versionDoc = await collection.findOne({});
    if (!versionDoc) {
        versionDoc = {
            _id: new ObjectId(),
            current: UNVERSIONED,
            previous: null
        };
        await collection.insertOne(versionDoc);
        log.info(
            `no ${VERSION_COLLECTION} found; created it with`,
            `version ${UNVERSIONED}`
        );
    }

    var storedVersion = versionDoc.current;
    if (!semver.valid(storedVersion)) {
        throw new Error(
            `invalid version "${storedVersion}" in ${VERSION_COLLECTION}`
        );
    }

    context.repoVersion = isRepoVersionValid ? repoVersion : undefined;
    context.storedVersion = storedVersion;
    context.versionDocId = versionDoc._id;

    if (!isProduction) {
        log.info(
            `development mode; database version ${storedVersion},`
            + ` psydb version ${repoVersion || 'unknown'} (not compared)`
        );
        return;
    }

    if (semver.gt(storedVersion, repoVersion)) {
        throw new Error(
            `database version ${storedVersion} is newer than `
            + `psydb version ${repoVersion}; refusing to start `
            + '(downgrades are not supported)'
        );
    }

    log.info(
        semver.gt(repoVersion, storedVersion)
        ? `database version ${storedVersion} -> psydb ${repoVersion}`
        : `database version ${storedVersion} is up to date`
    );
}

comparePsyDBVersion.VERSION_COLLECTION = VERSION_COLLECTION;
module.exports = comparePsyDBVersion;

'use strict';
var { execSync } = require('child_process');

// NOTE: same lookup as psydb-ui/src/get-build-version.js;
// PSYDB_VERSION is exported by dockerize/setup-env.sh,
// otherwise the latest git tag of the checkout is used
var getRepoVersion = () => {
    if (process.env.PSYDB_VERSION) {
        return process.env.PSYDB_VERSION;
    }
    try {
        return execSync('git describe --tags --abbrev=0', {
            cwd: __dirname, stdio: [ 'ignore', 'pipe', 'ignore' ]
        }).toString().trim();
    }
    catch (e) {
        return undefined;
    }
}

module.exports = getRepoVersion;

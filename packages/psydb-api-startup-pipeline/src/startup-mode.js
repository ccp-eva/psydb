'use strict';

var MODES = [ 'production', 'development' ];

// production (default): pending migrations run on startup, the database
// version is checked and updated
// development: pending migrations are only listed (run them via the
// migrate command), the database version is neither checked nor updated
//
// set via PSYDB_STARTUP_MODE (e.g. in the "dev" npm script) or
// config.startup.mode
var getStartupMode = (config) => {
    var mode = (
        process.env.PSYDB_STARTUP_MODE
        || (config.startup && config.startup.mode)
        || 'production'
    );
    if (!MODES.includes(mode)) {
        throw new Error(
            `invalid startup mode "${mode}"; use one of ${MODES.join(', ')}`
        );
    }
    return mode;
}

module.exports = getStartupMode;

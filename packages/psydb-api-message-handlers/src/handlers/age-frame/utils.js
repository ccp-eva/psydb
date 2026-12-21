'use strict';
var debug = require('debug')('psydb:api:message-handlers');
var datefns = require('date-fns');
var { timeshiftAgeFrame } = require('@mpieva/psydb-common-lib');

var checkAgeFrameIntervalIsPlausible = (interval) => {
    debug({ interval });
    var shifted = timeshiftAgeFrame({
        ageFrame: interval,
        sourceDate: new Date(0)
    });
    debug({ shifted });
    if (shifted.start.getTime() < shifted.end.getTime()) {
        return true;
    }
    else {
        return false;
    }
}

module.exports = {
    checkAgeFrameIntervalIsPlausible
}

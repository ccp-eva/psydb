'use strict';
// NOTE: plain console on purpose so that startup output always ends up
// in the journal, regardless of the DEBUG setting
var prefix = '[psydb startup]';

module.exports = {
    info: (...args) => console.log(prefix, ...args),
    warn: (...args) => console.warn(prefix, ...args),
    error: (...args) => console.error(prefix, ...args),
}

'use strict';
var { ExactObject, SaneString } = require('@mpieva/psydb-schema-fields');

var timezone = { type: 'string' };

module.exports = {
    Setup: () => ExactObject({
        properties: { password: { type: 'string' }, timezone },
        required: []
    }),
    Confirm: () => ExactObject({
        properties: { code: SaneString(), timezone },
        required: [ 'code' ]
    }),
    Remove: () => ExactObject({
        properties: { password: { type: 'string' }, timezone },
        required: [ 'password' ]
    }),
};

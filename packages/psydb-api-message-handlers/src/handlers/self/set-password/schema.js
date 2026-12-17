'use strict';
var {
    ExactObject,
    Password,
} = require('@mpieva/psydb-schema-fields');

var { Message } = require('@mpieva/psydb-schema-helpers');

var createSchema = ({ messageType } = {}) => {
    return Message({
        type: messageType,
        payload: ExactObject({
            properties: {
                currentPassword: Password(),
                // NOTE: length etc. is checked by assertPasswordStrength()
                newPassword: Password(),
            },
            required: [
                'currentPassword',
                'newPassword',
            ]
        })
    });
}

module.exports = createSchema;

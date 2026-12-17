'use strict';
var {
    ExactObject,
    Id,
    EventId,
    StringConst,
    DefaultBool,
    Password,
} = require('@mpieva/psydb-schema-fields');

var MessageSchema = require('@mpieva/psydb-schema-helpers').Message,
    messageType = require('./message-type');

var createSchema = ({ recordSchemas, message }) => {
    var schema = MessageSchema({
        type: messageType,
        payload: { oneOf: [
            ExactObject({
                properties: {
                    id: Id(),
                    lastKnownEventId: EventId(),
                    method: StringConst({ value: 'auto' }),
                },
                required: [ 'id', 'method' ]
            }),
            ExactObject({
                properties: {
                    id: Id(),
                    lastKnownEventId: EventId(),
                    method: StringConst({ value: 'manual' }),
                    // NOTE: length etc. is checked by assertPasswordStrength()
                    password: Password(),
                    sendMail: DefaultBool()
                },
                required: [
                    'id', 'method',
                    'password', 'sendMail'
                ]
            }),
        ]}
    });

    return schema;
};

module.exports = createSchema;

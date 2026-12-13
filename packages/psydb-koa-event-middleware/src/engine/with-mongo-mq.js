'use strict';
// NOTE: local replacement for @cdxoo/koa-mongo-mq@1.4.0
// (same options and behavior), so that we depend on
// @cdxoo/mongo-mq directly and can use the mongodb 4.x version
var MongoMQ = require('@cdxoo/mongo-mq');

var defaultSetupContextProps = (context, envelope) => {
    context.correlationId = envelope._id;
};

var withMongoMQ = (options) => {
    checkOptions(options);

    var {
        createId,
        ephemeralCollectionName,
        persistCollectionName,

        contextDbHandleProp = 'db',
        contextMessageProp = 'message',

        createAdditionalEnvelopeProps,
        setupContextProps = defaultSetupContextProps,
        redactMessageOnQueue,
        redactMessageOnPersist,
    } = options;

    return async (context, next) => {
        var {
            [contextDbHandleProp]: db,
            [contextMessageProp]: message
        } = context;

        if (!db) {
            throw new Error('failed to get database handle from context');
        }
        if (!message) {
            throw new Error('failed to get message from context');
        }

        var mq = MongoMQ({
            db,
            createId,
            ephemeralCollectionName,
            persistCollectionName,
            ...(createAdditionalEnvelopeProps && {
                additionalEnvelopeProps: createAdditionalEnvelopeProps(context)
            }),
            redactMessageOnQueue,
            redactMessageOnPersist,
        });

        var { message: _unused, ...envelope } = await mq.add(message);

        setupContextProps(context, envelope);

        await next();

        await mq.persist(envelope._id);
        await mq.remove(envelope._id);
    }
};

var checkOptions = (options) => {
    var {
        createId,
        ephemeralCollectionName,
        persistCollectionName,
        contextDbHandleProp = 'db',
        contextMessageProp = 'message',
        ...optionalFunctions
    } = options;

    if (typeof createId !== 'function') {
        throw new Error('parameter "createId" is required and must be a function');
    }
    if (!ephemeralCollectionName) {
        throw new Error('parameter "ephemeralCollectionName" is required');
    }
    if (!persistCollectionName) {
        throw new Error('parameter "persistCollectionName" is required');
    }
    for (var [ key, value ] of Object.entries({
        contextDbHandleProp, contextMessageProp
    })) {
        if (typeof value !== 'string') {
            throw new Error(`parameter "${key}" must be a string`);
        }
    }
    for (var key of [
        'createAdditionalEnvelopeProps',
        'setupContextProps',
        'redactMessageOnQueue',
        'redactMessageOnPersist',
    ]) {
        var value = optionalFunctions[key];
        if (value && typeof value !== 'function') {
            throw new Error(`parameter "${key}" must be a function`);
        }
    }
}

module.exports = withMongoMQ;

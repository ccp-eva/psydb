'use strict';
var debug = require('debug')('psydb:api:endpoints:event');
    
var compose = require('koa-compose');
var { ObjectId } = require('mongodb');
var { nanoid } = require('nanoid');

var {
    withEventEngine,
    // FIXME: theese will be moved inside handlers themselves
    // as they are distinct from the actual event engine
    withDefaultContextSetup,
    withDefaultResponseBody,
} = require('@mpieva/psydb-koa-event-middleware');

var availableMessageHandlers = require('@mpieva/psydb-api-message-handlers');
var { createMissingIndexes } = require('@mpieva/psydb-api-mongo-indexes');

var createMessageHandling = ({
    enableMessageChecks = true,
    forcedPersonnelId,
} = {}) => {

    var mqSettings = {
        createId: () => nanoid(),
        createAdditionalEnvelopeProps: (context) => {
            var { personnelId, apiKey } = context.self;
            return {
                personnelId,
                ...(apiKey && { apiKey }),
            }
        },
        redactMessageOnQueue: (incomingMessage) => {
            // we dont want to store password in text form
            // see handlers/set-personnel-password
            var {
                password,
                newPassword,
                currentPassword,
                ...redactedPayload
            } = incomingMessage.payload;

            if (password, newPassword, currentPassword) {
                console.log('redacting payload password');
            }
            return {
                ...incomingMessage,
                payload: redactedPayload
            }
        },
        /*redactMessageOnPersist: (ephemeralMessage) => {
            // TODO: only while developing stuff
            var persistentMessage = ephemeralMessage;
            return persistentMessage;
        }*/
    };
    var rohrpostSettings = {
        createChannelId: () => ObjectId(),
        createChannelEventId: () => ObjectId(),
        createChannelSessionId: () => ObjectId(),

        enableTransactions: false,
        enableOptimisticLocking: false,
    };

    return compose([
        //async (context, next) => { console.dir(context, { depth: 3}); await next(); },
        withDefaultContextSetup({ forcedPersonnelId }),
        async (context, next) => {
            var { type, payload } = context.request.body;
            debug(type, JSON.stringify(payload));
            await next();
        },

        withEventEngine({
            mqSettings,
            rohrpostSettings,
            availableMessageHandlers,

            enableMessageChecks,
        }),

        maybeCreateMissingIndexes,

        withDefaultResponseBody,
    ]);
};

// NOTE: sort and age frame indexes depend on the custom record types
// (display fields, age frame field), so they are (re)created after every
// successful custom-record-types/* message; this only runs when the
// event engine didnt throw
var maybeCreateMissingIndexes = async (context, next) => {
    var { type } = context.request.body || {};
    if (/^custom-record-types\//.test(type)) {
        try {
            await createMissingIndexes({ db: context.db });
        }
        catch (error) {
            // NOTE: the message itself succeeded; missing indexes are
            // created again on the next api startup at the latest
            console.error('creating missing indexes failed', error);
        }
    }
    await next();
}

module.exports = createMessageHandling;

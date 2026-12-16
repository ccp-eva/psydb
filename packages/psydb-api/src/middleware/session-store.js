'use strict';
var crypto = require('crypto');
var { sessions, withRetracedErrors } = require('@mpieva/psydb-api-lib');

var ONE_DAY = 24 * 60 * 60 * 1000;

var createSessionKey = () => crypto.randomBytes(32).toString('hex');

// NOTE: only the hash is stored, so sessions can not be
// taken over by someone who can read the db or a dump of it
var hashSessionKey = (key) => (
    crypto.createHash('sha256').update(key).digest('hex')
);

// store for koa-session, which creates one instance per request
class SessionStore {
    constructor (context) {
        this.context = context;
        this.storedKey = undefined;
        this.shouldRegenerate = false;

        // has to be called when signing in, and when 2fa is finished, so that
        // a session key somebody got hold of before that is worthless
        context.regenerateSession = () => {
            this.shouldRegenerate = true;
            context.session.save();
        }
    }

    getCollection () {
        return this.context.db.collection(sessions.SESSION_COLLECTION);
    }

    async get (key) {
        var _id = hashSessionKey(key);
        // NOTE: mongodb removes expired ones only about once a minute
        var record = await withRetracedErrors(
            this.getCollection().findOne({
                _id, expiresAt: { $gt: new Date() }
            })
        );
        if (!record) {
            return undefined;
        }
        this.storedKey = key;
        this.context.sessionId = _id;
        return record.data;
    }

    async set (key, data, maxAge) {
        var values = {
            personnelId: data.personnelId,
            data,
            expiresAt: new Date(
                Date.now() + (typeof maxAge === 'number' ? maxAge : ONE_DAY)
            ),
        };
        var isStored = this.storedKey === key;
        // NOTE: this is what ends up in the cookie, see ./session
        this.context.sessionKey = key;

        // NOTE: sessions can be revoked while a request is still running;
        // in that case it must not be created again
        if (isStored && !this.shouldRegenerate) {
            await withRetracedErrors(
                this.getCollection().updateOne(
                    { _id: hashSessionKey(key) }, { $set: values }
                )
            );
            return;
        }
        if (isStored) {
            var { deletedCount } = await withRetracedErrors(
                this.getCollection().deleteOne({ _id: hashSessionKey(key) })
            );
            if (deletedCount !== 1) {
                return;
            }
            key = this.context.sessionKey = createSessionKey();
        }

        await withRetracedErrors(
            this.getCollection().insertOne({
                _id: hashSessionKey(key), ...values
            })
        );
    }

    async destroy (key) {
        await withRetracedErrors(
            this.getCollection().deleteOne({ _id: hashSessionKey(key) })
        );
    }
}

module.exports = { SessionStore, createSessionKey };

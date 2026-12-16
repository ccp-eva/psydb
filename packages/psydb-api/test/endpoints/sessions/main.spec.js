'use strict';
var { expect } = require('chai');
var { ObjectId } = require('mongodb');
var createAgent = require('@mpieva/psydb-axios-test-wrapper');
var { sessions } = require('@mpieva/psydb-api-lib');
var { SessionStore } = require('../../../src/middleware/session-store');

var credentials = { email: 'root@example.com', password: 'test1234' };
var KEY = 'koa:sess';

describe('endpoints/sessions', function () {
    var db, app, agents, personnelId;
    beforeEach(async function () {
        await this.restore('init-minimal-with-api-key');
        db = this.getDbHandle();
        agents = [];
        ({ _id: personnelId } = await db.collection('personnel').findOne({
            'gdpr.state.emails.email': credentials.email
        }));
    });
    afterEach(function () {
        agents.forEach(it => it.close());
    });

    var setup = (context, apiConfig) => {
        ({ app } = context.createKoaApi({ apiConfig: {
            apiKeyAuth: { isEnabled: false }, ...apiConfig
        }}));
    }
    var createSession = () => {
        var agent = createAgent(app.callback(), { enableCookies: true });
        agents.push(agent);
        return agent;
    }
    var send = async (promise) => {
        try {
            return await promise;
        }
        catch (e) {
            if (!e.response) { throw e; }
            return e.response;
        }
    }
    var signIn = (agent, override) => send(
        agent.post('/sign-in', { ...credentials, ...override })
    );
    var access = async (agent, options) => (
        (await send(agent.get('/self', options))).status
    );
    var message = async (agent, type, payload) => (
        (await send(agent.post('/', {
            type, timezone: 'Europe/Berlin', payload
        }))).status
    );
    var getCookies = (response) => (
        (response.headers['set-cookie'] || []).map(it => it.split(';')[0])
    );
    // i.e. someone who copied the cookies
    var accessWith = (cookies) => access(createSession(), {
        headers: { Cookie: cookies.join('; ') }
    });
    var find = () => (
        db.collection('personnelSession').find().toArray()
    );

    it('stores session without its key', async function () {
        setup(this);
        var a = createSession();
        var [ cookie ] = getCookies(await signIn(a));
        var key = cookie.replace(`${KEY}=`, '');
        expect(key).to.match(/^[0-9a-f]{64}$/);

        var [ record, ...others ] = await find();
        expect(others).to.eql([]);
        expect(JSON.stringify(record)).not.to.contain(key);
        expect(record.personnelId).to.eql(personnelId);
        expect(record.expiresAt).to.be.greaterThan(new Date());
        expect(await accessWith([ cookie ])).to.eql(200);
        expect(await accessWith([ `${KEY}=${record._id}` ])).to.eql(401);
    });

    it('does not create sessions for anonymous requests', async function () {
        setup(this);
        var a = createSession();
        expect(await access(a)).to.eql(401);
        expect((await signIn(a, { password: 'wrong' })).status).to.eql(401);
        expect(await find()).to.eql([]);
    });

    it('sign-out ends copies of the session as well', async function () {
        setup(this);
        var a = createSession();
        var cookies = getCookies(await signIn(a));
        expect(await accessWith(cookies)).to.eql(200);
        await a.post('/sign-out');
        expect(await access(a)).to.eql(401);
        expect(await accessWith(cookies)).to.eql(401);
        expect(await find()).to.eql([]);
    });

    it('expired sessions are not accepted', async function () {
        setup(this);
        var a = createSession();
        await signIn(a);
        await db.collection('personnelSession').updateOne(
            {}, { $set: { expiresAt: new Date(Date.now() - 1) }}
        );
        expect(await access(a)).to.eql(401);
    });

    it('key changes on sign-in and when 2fa is finished', async function () {
        setup(this, { twoFactorAuth: { email: { isEnabled: true }}});
        var a = createSession();
        var first = getCookies(await signIn(a));
        var second = getCookies(await signIn(a));
        expect(second).not.to.eql(first);
        expect(await accessWith(first)).to.eql(401);
        expect(await accessWith(second)).to.eql(801);

        var { code } = await db.collection('twoFactorAuthCodes').findOne();
        var third = getCookies(await send(
            a.post('/two-factor-code/match', { twoFactorCode: code })
        ));
        expect(third).not.to.eql(second);
        expect(await access(a)).to.eql(200);
        expect(await accessWith(second)).to.eql(401);
        expect(await accessWith(third)).to.eql(200);
        expect(await find()).to.have.length(1);
    });

    it('works with signed cookies', async function () {
        setup(this, { sessionSig: { keys: [ 'only-for-tests' ] }});
        var a = createSession();
        var cookies = getCookies(await signIn(a));
        expect(cookies).to.have.length(2);
        expect(await access(a)).to.eql(200);
        expect(await accessWith(cookies)).to.eql(200);
        expect(await accessWith(cookies.slice(0, 1))).to.eql(401);
    });

    it('changing own password ends all other sessions', async function () {
        setup(this);
        var [ a, b ] = [ createSession(), createSession() ];
        await signIn(a);
        await signIn(b);

        var newPassword = 'new-password-1234';
        expect(await message(a, 'self/set-password', {
            currentPassword: 'wrong', newPassword
        })).to.eql(400);
        expect(await access(b)).to.eql(200);

        expect(await message(a, 'self/set-password', {
            currentPassword: credentials.password, newPassword
        })).to.eql(200);
        expect(await access(a)).to.eql(200);
        expect(await access(b)).to.eql(401);

        expect((await signIn(b)).status).to.eql(401);
        expect((await signIn(b, { password: newPassword })).status).to.eql(200);
        expect(await access(b)).to.eql(200);
    });

    it('password set by staff ends all sessions of that user', async function () {
        setup(this);
        var { _id, ...rest } = await (
            db.collection('personnel').findOne({ _id: personnelId })
        );
        var otherId = new ObjectId();
        rest.gdpr.state.emails = [
            { email: 'other@example.com', isPrimary: true }
        ];
        await db.collection('personnel').insertOne({ ...rest, _id: otherId });
        var { passwordHash } = await (
            db.collection('personnelShadow').findOne({ _id: personnelId })
        );
        await db.collection('personnelShadow').insertOne({
            _id: otherId, passwordHash
        });

        var [ a, b, c ] = [
            createSession(), createSession(), createSession()
        ];
        await signIn(a);
        await signIn(b, { email: 'other@example.com' });
        await signIn(c, { email: 'other@example.com' });
        expect(await access(b)).to.eql(200);

        expect(await message(a, 'set-personnel-password', {
            id: otherId, method: 'manual',
            password: 'new-password-1234', sendMail: false
        })).to.eql(200);
        expect(await access(a)).to.eql(200);
        expect(await access(b)).to.eql(401);
        expect(await access(c)).to.eql(401);
    });

    it('revoked sessions are not saved again by running requests', async function () {
        for (var shouldRegenerate of [ false, true ]) {
            var createStore = () => new SessionStore({
                db, session: { save: () => {} }
            });
            var data = { personnelId, hasFinishedTwoFactorAuth: true };
            await createStore().set('some-key', data, 10000);

            var store = createStore();
            expect(await store.get('some-key')).to.eql(data);
            await sessions.revokeSessions({ db, personnelId });
            if (shouldRegenerate) {
                store.context.regenerateSession();
            }
            await store.set('some-key', data, 10000);
            expect(await find()).to.eql([]);
        }
    });
});

'use strict';
var { expect } = require('chai');
var createAgent = require('@mpieva/psydb-axios-test-wrapper');
var { twoFactorAuth } = require('@mpieva/psydb-api-lib');
var { totp } = twoFactorAuth;

var credentials = { email: 'root@example.com', password: 'test1234' };
var password = credentials.password;

var EMAIL = { email: { isEnabled: true }};
var encryptionKey = 'only-for-tests-'.repeat(3);
var AUTHENTICATOR = { authenticator: { isEnabled: true, encryptionKey }};

describe('endpoints/two-factor', function () {
    var db, app, agents;
    beforeEach(async function () {
        await this.restore('init-minimal-with-api-key');
        db = this.getDbHandle();
        agents = [];
    });
    afterEach(function () {
        agents.forEach(it => it.close());
    });

    var setup = (context, twoFactorAuth) => {
        ({ app } = context.createKoaApi({ apiConfig: {
            twoFactorAuth,
            apiKeyAuth: { isEnabled: true, allowedIps: [ '::/0' ] },
        }}));
    }
    // NOTE: every agent has its own cookies i.e. its own session
    var createSession = () => {
        var agent = createAgent(app.callback(), { enableCookies: true });
        agents.push(agent);
        return agent;
    }
    var statusOf = async (promise) => {
        try {
            return (await promise).status;
        }
        catch (e) {
            if (!e.response) { throw e; }
            return e.response.status;
        }
    }
    var signIn = (agent) => statusOf(agent.post('/sign-in', credentials));
    var access = (agent, query = '') => statusOf(agent.get('/self' + query));
    var match = (agent, twoFactorCode) => statusOf(
        agent.post('/two-factor-code/match', { twoFactorCode })
    );
    var getMailCode = async () => (
        (await db.collection('twoFactorAuthCodes').findOne()).code
    );
    var getMethod = async (agent) => (
        (await agent.get('/two-factor-code/status')).data.data.method
    );
    var nextCode = (secret, offset = 0) => totp.generateCode({
        secret, step: totp.getStep() + offset
    });
    var enroll = async (agent, body = {}) => {
        var { data: { data: { secret, url }}} = await agent.post(
            '/two-factor-authenticator/setup', body
        );
        var { data: { data: { recoveryCodes }}} = await agent.post(
            '/two-factor-authenticator/confirm', { code: nextCode(secret) }
        );
        return { secret, url, recoveryCodes };
    }

    describe('session check', function () {
        it('sign-out of another session does not skip 2fa', async function () {
            setup(this, EMAIL);
            var [ a, b ] = [ createSession(), createSession() ];
            expect(await signIn(a)).to.eql(801);
            expect(await signIn(b)).to.eql(801);
            await b.post('/sign-out');
            expect(await access(a)).to.eql(801);
        });

        it('finishing in another session does not skip 2fa', async function () {
            setup(this, EMAIL);
            var [ a, b ] = [ createSession(), createSession() ];
            await signIn(a);
            await signIn(b);
            expect(await match(b, await getMailCode())).to.eql(200);
            expect(await access(b)).to.eql(200);
            expect(await access(a)).to.eql(801);
            expect(await match(a, '123456')).to.eql(803);
        });

        it('unverified api key does not skip 2fa', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            expect(await access(a, '?apiKey=foo')).to.eql(801);
        });

        it('valid api key works without 2fa', async function () {
            setup(this, EMAIL);
            var { apiKey } = await db.collection('apiKey').findOne();
            var a = createSession();
            expect(await access(a, `?apiKey=${apiKey}`)).to.eql(200);
            expect(await access(a, '?apiKey=foo')).to.eql(401);
        });

        it('new sign-in does not affect finished sessions', async function () {
            setup(this, EMAIL);
            var [ a, b ] = [ createSession(), createSession() ];
            await signIn(a);
            await match(a, await getMailCode());
            await signIn(b);
            expect(await access(a)).to.eql(200);
        });

        it('signing in again requires 2fa again', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            await match(a, await getMailCode());
            expect(await signIn(a)).to.eql(801);
            expect(await access(a)).to.eql(801);
        });
    });

    describe('email', function () {
        it('code expires', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            await db.collection('twoFactorAuthCodes').updateOne(
                {}, { $set: { expiresAt: new Date(Date.now() - 1) }}
            );
            expect(await match(a, await getMailCode())).to.eql(803);
        });

        it('limits attempts even when requesting new code', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            for (var i = 0; i < 5; i += 1) {
                expect(await match(a, 'aaaaaa')).to.eql(803);
            }
            await a.post('/two-factor-code/resend', {});
            expect(await match(a, await getMailCode())).to.eql(804);

            await db.collection('twoFactorAuthAttempts').updateOne(
                {}, { $set: { expiresAt: new Date(Date.now() - 1) }}
            );
            expect(await match(a, await getMailCode())).to.eql(200);
        });

        it('authenticator endpoints are unavailable', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            await match(a, await getMailCode());
            expect(await statusOf(
                a.post('/two-factor-authenticator/setup', { password })
            )).to.eql(400);
        });
    });

    describe('authenticator', function () {
        it('requires setup on sign-in when its the only method', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            expect(await signIn(a)).to.eql(801);
            expect(await getMethod(a)).to.eql('authenticator-setup');
            expect(await access(a)).to.eql(801);
            expect(await match(a, '123456')).to.eql(801);
            expect(
                await db.collection('twoFactorAuthCodes').countDocuments()
            ).to.eql(0);

            var { secret, url, recoveryCodes } = await enroll(a);
            expect(url).to.match(/^otpauth:\/\/totp\/PsyDB:root%40example\.com\?/);
            expect(recoveryCodes).to.have.length(10);
            expect(await access(a)).to.eql(200);

            var b = createSession();
            await signIn(b);
            expect(await getMethod(b)).to.eql('authenticator');
            // second setup must not be possible with just the password
            expect(await statusOf(
                b.post('/two-factor-authenticator/setup', { password })
            )).to.eql(801);

            // code of the setup was already used
            expect(await match(b, nextCode(secret))).to.eql(803);
            expect(await match(b, nextCode(secret, 1))).to.eql(200);
            expect(await access(b)).to.eql(200);
        });

        it('does not start without encryption key', function () {
            for (var encryptionKey of [ undefined, '', 'too-short' ]) {
                expect(() => setup(this, {
                    authenticator: { isEnabled: true, encryptionKey }
                })).to.throw('encryptionKey');
            }
        });

        it('stores secrets encrypted and bound to the user', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);

            var { data: { data: { secret }}} = await a.post(
                '/two-factor-authenticator/setup', {}
            );
            var find = () => (
                db.collection('twoFactorAuthenticators').findOne()
            );
            expect((await find()).pending.secret).to.match(/^v1:/);
            expect(JSON.stringify(await find())).not.to.contain(secret);

            await a.post('/two-factor-authenticator/confirm', {
                code: nextCode(secret)
            });
            var record = await find();
            expect(record.active.secret).to.match(/^v1:/);
            expect(JSON.stringify(record)).not.to.contain(secret);

            var { decryptSecret } = require(
                '@mpieva/psydb-api-lib/src/two-factor-auth/secret-encryption'
            );
            var bag = {
                apiConfig: { twoFactorAuth: AUTHENTICATOR },
                personnelId: record._id,
                encrypted: record.active.secret,
            };
            expect(decryptSecret(bag)).to.eql(secret);
            expect(
                () => decryptSecret({ ...bag, personnelId: 'other' })
            ).to.throw('could not decrypt');
        });

        it('recovery codes still work with changed key', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);
            var { secret, recoveryCodes } = await enroll(a);

            setup(this, { authenticator: {
                isEnabled: true, encryptionKey: 'another-key-'.repeat(3)
            }});
            app.silent = true;
            var b = createSession();
            await signIn(b);
            expect(await match(b, nextCode(secret, 1))).to.eql(500);
            expect(await access(b)).to.eql(801);
            expect(await match(b, recoveryCodes[0])).to.eql(200);
        });

        it('recovery codes can be disabled', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);
            var { secret, recoveryCodes } = await enroll(a);

            setup(this, { authenticator: {
                ...AUTHENTICATOR.authenticator, enableRecoveryCodes: false
            }});
            // existing ones stop working, app codes dont
            var b = createSession();
            await signIn(b);
            expect(await match(b, recoveryCodes[0])).to.eql(803);
            expect(await match(b, nextCode(secret, 1))).to.eql(200);

            // new setup does not create any
            var { recoveryCodes: none } = await enroll(b, { password });
            expect(none).to.eql([]);
            var { active } = await (
                db.collection('twoFactorAuthenticators').findOne()
            );
            expect(active.recoveryCodeHashes).to.eql([]);
        });

        it('recovery codes work once', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);
            var { recoveryCodes } = await enroll(a);

            var b = createSession();
            await signIn(b);
            expect(
                await match(b, recoveryCodes[0].toLowerCase())
            ).to.eql(200);

            var c = createSession();
            await signIn(c);
            expect(await match(c, recoveryCodes[0])).to.eql(803);
        });

        it('limits attempts', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);
            var { secret } = await enroll(a);

            var b = createSession();
            await signIn(b);
            for (var i = 0; i < 5; i += 1) {
                expect(await match(b, 'aaaaaa')).to.eql(803);
            }
            expect(await match(b, nextCode(secret, 1))).to.eql(804);
        });
    });

    describe('disabled log-in', function () {
        var setCanLogIn = (value) => db.collection('personnel').updateOne(
            { 'gdpr.state.emails.email': credentials.email },
            { $set: { 'scientific.state.canLogIn': value }}
        );

        it('ends running sessions but not api keys', async function () {
            setup(this, undefined);
            var { apiKey } = await db.collection('apiKey').findOne();
            var a = createSession();
            expect(await signIn(a)).to.eql(200);
            expect(await access(a)).to.eql(200);

            await setCanLogIn(false);
            expect(await access(a)).to.eql(401);
            expect(await signIn(createSession())).to.eql(401);
            expect(
                await access(createSession(), `?apiKey=${apiKey}`)
            ).to.eql(200);
        });

        it('stops half finished sign-in', async function () {
            setup(this, EMAIL);
            var a = createSession();
            await signIn(a);
            await setCanLogIn(false);
            expect(await match(a, await getMailCode())).to.eql(401);
            expect(await access(a)).to.eql(401);
        });

        it('cannot be disabled for own account', async function () {
            setup(this, undefined);
            var a = createSession();
            await signIn(a);

            var { _id: id, gdpr, scientific } = await (
                db.collection('personnel').findOne({
                    'gdpr.state.emails.email': credentials.email
                })
            );
            // NOTE: patching requires at least one entry
            var { ObjectId } = require('mongodb');
            scientific.state.systemPermissions.accessRightsByResearchGroup = [
                { researchGroupId: new ObjectId(), permission: 'write' }
            ];
            var patch = async (id, canLogIn) => {
                try {
                    var { internals: _g, ...gdprProps } = gdpr.state;
                    var { internals: _s, ...sciProps } = scientific.state;
                    var r = await a.post('/', {
                        type: 'personnel/patch', timezone: 'Europe/Berlin',
                        payload: { id, props: {
                            gdpr: gdprProps,
                            scientific: { ...sciProps, canLogIn }
                        }}
                    });
                    return r.status;
                }
                catch (e) {
                    if (!e.response) { throw e; }
                    return e.response.data.apiStatus;
                }
            }
            expect(await patch(id, true)).to.eql(200);
            expect(await patch(id, false)).to.eql('CannotDisableOwnLogin');
            expect(await access(a)).to.eql(200);

            // other accounts still can be disabled
            var { _id, ...rest } = await (
                db.collection('personnel').findOne({ _id: id })
            );
            var otherId = new ObjectId();
            await db.collection('personnel').insertOne({
                ...rest, _id: otherId
            });
            gdpr = { state: {
                ...gdpr.state,
                emails: [{ email: 'other@example.com', isPrimary: true }]
            }};
            expect(await patch(otherId, false)).to.eql(200);
            var other = await (
                db.collection('personnel').findOne({ _id: otherId })
            );
            expect(other.scientific.state.canLogIn).to.eql(false);
        });
    });

    describe('revoked sessions', function () {
        // a and b are fully signed in, c only passed the password check
        var setupSessions = async (context) => {
            setup(context, AUTHENTICATOR);
            var [ a, b, c ] = [
                createSession(), createSession(), createSession()
            ];
            await signIn(a);
            var { secret } = await enroll(a);
            await signIn(b);
            expect(await match(b, nextCode(secret, 1))).to.eql(200);
            await signIn(c);
            expect(await access(a)).to.eql(200);
            expect(await access(b)).to.eql(200);
            return { a, b, c };
        }
        var methodStatus = (agent) => statusOf(
            agent.get('/two-factor-code/status')
        );

        it('removing ends all other sessions', async function () {
            var { a, b, c } = await setupSessions(this);
            await a.post('/two-factor-authenticator/remove', { password });
            expect(await access(a)).to.eql(200);
            expect(await access(b)).to.eql(401);
            expect(await methodStatus(c)).to.eql(401);
            expect(await statusOf(
                c.post('/two-factor-authenticator/setup', {})
            )).to.eql(401);
        });

        it('replacing ends all other sessions', async function () {
            var { a, b, c } = await setupSessions(this);
            // unconfirmed setup must not have an effect
            await a.post('/two-factor-authenticator/setup', { password });
            expect(await access(b)).to.eql(200);

            await enroll(a, { password });
            expect(await access(a)).to.eql(200);
            expect(await access(b)).to.eql(401);
            expect(await methodStatus(c)).to.eql(401);
        });

        it('reset by staff ends all sessions but not api keys', async function () {
            var { a, b, c } = await setupSessions(this);
            var { apiKey } = await db.collection('apiKey').findOne();
            var { _id: id } = await db.collection('personnel').findOne({
                'gdpr.state.emails.email': credentials.email
            });
            expect(await statusOf(a.post('/', {
                type: 'reset-personnel-authenticator',
                timezone: 'Europe/Berlin',
                payload: { id }
            }))).to.eql(200);

            expect(await access(a)).to.eql(401);
            expect(await access(b)).to.eql(401);
            expect(await methodStatus(c)).to.eql(401);
            expect(
                await access(createSession(), `?apiKey=${apiKey}`)
            ).to.eql(200);

            // signing in again works
            expect(await signIn(b)).to.eql(801);
            await enroll(b);
            expect(await access(b)).to.eql(200);
        });
    });

    describe('status for staff', function () {
        it('shows if an authenticator is registered', async function () {
            setup(this, AUTHENTICATOR);
            var a = createSession();
            await signIn(a);
            var { _id: id } = await db.collection('personnel').findOne({
                'gdpr.state.emails.email': credentials.email
            });
            var url = `/personnel/${id}/authenticator-status`;
            expect(await statusOf(a.get(url))).to.eql(801);

            await enroll(a);
            var getData = async () => (await a.get(url)).data.data;
            expect(await getData()).to.eql({ isEnrolled: true });

            // started but unconfirmed setup does not count
            await a.post('/two-factor-authenticator/remove', { password });
            await a.post('/two-factor-authenticator/setup', { password });
            expect(await getData()).to.eql({ isEnrolled: false });

            expect(await statusOf(
                a.get('/personnel/foo/authenticator-status')
            )).to.eql(400);
            expect(await statusOf(
                a.get(`/personnel/${'0'.repeat(24)}/authenticator-status`)
            )).to.eql(404);
        });

        it('requires permission to set passwords', async function () {
            var endpoint = require(
                '../../../src/endpoints/entities/personnel/authenticator-status'
            );
            var error;
            try {
                await endpoint({
                    db, params: { id: '0'.repeat(24) },
                    permissions: { hasFlag: () => false },
                });
            }
            catch (e) { error = e; }
            expect(error?.getInfo().statusCode).to.eql(403);
        });
    });

    describe('email and authenticator', function () {
        it('opt-in, removal and reset by staff', async function () {
            setup(this, { ...EMAIL, ...AUTHENTICATOR });
            var a = createSession();
            await signIn(a);
            expect(await getMethod(a)).to.eql('email');
            expect(await statusOf(
                a.post('/two-factor-authenticator/setup', { password })
            )).to.eql(801);
            await match(a, await getMailCode());

            expect(await statusOf(
                a.post('/two-factor-authenticator/setup', { password: 'x' })
            )).to.eql(400);
            await enroll(a, { password });

            var b = createSession();
            await signIn(b);
            expect(await getMethod(b)).to.eql('authenticator');
            expect(await statusOf(
                b.post('/two-factor-code/resend', {})
            )).to.eql(400);

            await a.post('/two-factor-authenticator/remove', { password });
            await signIn(b);
            expect(await getMethod(b)).to.eql('email');

            await enroll(a, { password });
            var { _id: id } = await db.collection('personnel').findOne({
                'gdpr.state.emails.email': credentials.email
            });
            await a.post('/', {
                type: 'reset-personnel-authenticator',
                timezone: 'Europe/Berlin',
                payload: { id }
            });
            await signIn(b);
            expect(await getMethod(b)).to.eql('email');
        });
    });
});

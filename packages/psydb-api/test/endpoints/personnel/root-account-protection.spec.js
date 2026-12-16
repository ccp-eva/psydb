'use strict';
var { expect } = require('chai');
var { ObjectId } = require('mongodb');
var createAgent = require('@mpieva/psydb-axios-test-wrapper');
var createSystemRole = require('@mpieva/psydb-driver-nodejs/src/interface/system-role/create');

var password = 'test1234';
var newPassword = 'new-password-1234';

describe('personnel/root-account-protection', function () {
    var db, app, agents, rootId, staffId, otherId;
    var researchGroupId, systemRoleId;
    beforeEach(async function () {
        await this.restore('init-minimal-with-api-key');
        db = this.getDbHandle();
        agents = [];
        ({ app } = this.createKoaApi({ apiConfig: {
            apiKeyAuth: { isEnabled: false },
        }}));

        var root = await db.collection('personnel').findOne({
            'gdpr.state.emails.email': 'root@example.com'
        });
        rootId = root._id;

        var a = await signIn('root@example.com');
        var create = async (type, props) => {
            var { data } = await a.post('/', {
                type, timezone: 'Europe/Berlin', payload: { props }
            });
            return new ObjectId(data.data[0].channelId);
        }
        researchGroupId = await create('researchGroup/create', {
            name: 'Some Group', shorthand: 'group',
            address: {}, description: '',
        });
        // NOTE: only the flags that matter here
        systemRoleId = new ObjectId();
        await db.collection('systemRole').insertOne({
            _id: systemRoleId,
            state: {
                name: 'staff admin',
                canWritePersonnel: true,
                canReadPersonnel: true,
                canSetPersonnelPassword: true,
                canAllowLogin: true,
            }
        });

        var { passwordHash } = await (
            db.collection('personnelShadow').findOne({ _id: rootId })
        );
        var createStaff = async (email) => {
            var _id = new ObjectId();
            await db.collection('personnel').insertOne({
                ...root, _id,
                gdpr: { ...root.gdpr, state: {
                    ...root.gdpr.state,
                    emails: [{ email, isPrimary: true }]
                }},
                scientific: { ...root.scientific, state: {
                    ...root.scientific.state,
                    hasRootAccess: false,
                    researchGroupSettings: [
                        { researchGroupId, systemRoleId }
                    ],
                }}
            });
            await db.collection('personnelShadow').insertOne({
                _id, passwordHash
            });
            return _id;
        }
        staffId = await createStaff('staff@example.com');
        otherId = await createStaff('other@example.com');
    });
    afterEach(function () {
        agents.forEach(it => it.close());
    });

    var signIn = async (email, pw = password) => {
        var agent = createAgent(app.callback(), { enableCookies: true });
        agents.push(agent);
        await agent.post('/sign-in', { email, password: pw });
        return agent;
    }
    var send = async (agent, type, payload) => {
        try {
            var { status } = await agent.post('/', {
                type, timezone: 'Europe/Berlin', payload
            });
            return status;
        }
        catch (e) {
            if (!e.response) { throw e; }
            return e.response.status;
        }
    }
    var setPassword = (agent, id) => send(agent, 'set-personnel-password', {
        id, method: 'manual', password: newPassword, sendMail: false
    });
    var find = (_id) => db.collection('personnel').findOne({ _id });
    var patch = async (agent, id, gdprOverride, sciOverride) => {
        var { gdpr, scientific } = await find(id);
        var { internals: _g, ...gdprProps } = gdpr.state;
        var {
            internals: _s, hasRootAccess, ...sciProps
        } = scientific.state;
        sciProps.systemPermissions.accessRightsByResearchGroup = [
            { researchGroupId: new ObjectId(), permission: 'write' }
        ];
        return send(agent, 'personnel/patch', { id, props: {
            gdpr: { ...gdprProps, ...gdprOverride },
            scientific: { ...sciProps, ...sciOverride },
        }});
    }
    var newEmails = [{ email: 'changed@example.com', isPrimary: true }];

    it('only root can set the password of root', async function () {
        var staff = await signIn('staff@example.com');
        expect(await setPassword(staff, rootId)).to.eql(403);
        expect(await setPassword(staff, otherId)).to.eql(200);

        // root password is unchanged
        var root = await signIn('root@example.com');
        expect(await setPassword(root, rootId)).to.eql(200);
        await signIn('root@example.com', newPassword);
    });

    it('only root can change the emails of root', async function () {
        var staff = await signIn('staff@example.com');
        expect(await patch(staff, rootId, { emails: newEmails })).to.eql(403);
        expect(
            (await find(rootId)).gdpr.state.emails[0].email
        ).to.eql('root@example.com');

        // everything else still can be edited
        expect(await patch(staff, rootId, { lastname: 'Foo' })).to.eql(200);
        expect((await find(rootId)).gdpr.state.lastname).to.eql('Foo');

        expect(await patch(staff, otherId, { emails: newEmails })).to.eql(200);
    });

    it('adding an email to root is not possible either', async function () {
        var staff = await signIn('staff@example.com');
        var { emails } = (await find(rootId)).gdpr.state;
        expect(await patch(staff, rootId, { emails: [
            ...emails.map(it => ({ ...it, isPrimary: false })),
            ...newEmails
        ]})).to.eql(403);
    });

    it('only root can disable log-in of root', async function () {
        var staff = await signIn('staff@example.com');
        var off = { canLogIn: false };
        expect(await patch(staff, rootId, {}, off)).to.eql(403);
        expect((await find(rootId)).scientific.state.canLogIn).to.eql(true);
        expect(await patch(staff, otherId, {}, off)).to.eql(200);
    });

    it('only root can remove or anonymize root', async function () {
        // NOTE: otherwise its rejected due to missing record access
        await db.collection('personnel').updateMany({}, { $set: {
            'scientific.state.systemPermissions.accessRightsByResearchGroup': [
                { researchGroupId, permission: 'write' }
            ]
        }});
        var staff = await signIn('staff@example.com');
        for (var type of [ 'personnel/clean-gdpr', 'personnel/remove' ]) {
            expect(await send(staff, type, { _id: rootId })).to.eql(403);
        }
        expect(
            (await find(rootId)).gdpr.state.emails[0].email
        ).to.eql('root@example.com');
        expect(
            await send(staff, 'personnel/clean-gdpr', { _id: otherId })
        ).to.eql(200);
    });

    it('editing staff requires the write permission', async function () {
        await db.collection('systemRole').updateOne(
            { _id: systemRoleId },
            { $set: { 'state.canWritePersonnel': false }}
        );
        var staff = await signIn('staff@example.com');
        expect(await patch(staff, otherId, { lastname: 'Foo' })).to.eql(403);
        // own record as well, since it contains the roles
        expect(await patch(staff, staffId, { lastname: 'Foo' })).to.eql(403);

        var root = await signIn('root@example.com');
        // NOTE: root has to send that one
        expect(await patch(root, otherId, { lastname: 'Foo' }, {
            hasRootAccess: false
        })).to.eql(200);
    });

    it('only root can write system roles and research groups', async function () {
        var staff = await signIn('staff@example.com');
        var root = await signIn('root@example.com');

        var group = {
            name: 'Other Group', shorthand: 'other',
            address: {}, description: '',
        };
        // NOTE: driver knows all the flags that the schema requires
        var roleProps;
        await createSystemRole({ name: 'Other Role', driver: {
            sendMessage: ({ payload }) => { roleProps = payload.props },
            getCache: () => ({ lastChannelIds: {} })
        }});
        for (var [ agent, status ] of [[ staff, 403 ], [ root, 200 ]]) {
            expect(await send(agent, 'researchGroup/create', {
                props: group
            })).to.eql(status);
            expect(await send(agent, 'researchGroup/patch', {
                id: researchGroupId, props: group
            })).to.eql(status);
            expect(await send(agent, 'systemRole/create', {
                props: roleProps
            })).to.eql(status);
            expect(await send(agent, 'systemRole/patch', {
                id: systemRoleId, props: roleProps
            })).to.eql(status);
        }
    });
});

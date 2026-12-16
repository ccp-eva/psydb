'use strict';
var { expect } = require('chai');
var { Permissions } = require('@mpieva/psydb-common-lib');
var allHandlers = require('../../src');

var variantTypes = [
    'inhouse', 'away-team', 'online-video-call', 'online-survey',
    'apestudies-wkprc-default', 'manual-only-participation'
];

// NOTE: flag === undefined means root only
var expected = {
    canWriteSubjects: [
        'subject/some_type/create', 'subject/some_type/patch',
    ],
    canWriteParticipation: [ 'subject/add-manual-participation' ],
    canWriteStudies: [
        'study/add-age-frame',
        'study/update-age-frame',
        'study/add-inhouse-test-location-type',
        'study/update-inhouse-test-location-type-settings',
        'study/add-subject-type',
        'study/update-subject-type-base-settings',
        'study/add-external-location-field',

        'ageFrame/remove',
        'subjectSelector/create', 'subjectSelector/remove',
        'experimentVariant/create', 'experiment-variant/remove',
        ...variantTypes.flatMap(it => [
            `experiment-variant-setting/${it}/create`,
            `experiment-variant-setting/${it}/patch`,
        ]),
        'experiment-variant-setting/remove',
        'experimentOperatorTeam/create', 'experimentOperatorTeam/patch',
        'experimentOperatorTeam/set-visibility',
    ],
    canWriteStudyTopics: [ 'studyTopic/create', 'studyTopic/patch' ],
    canWriteLocations: [
        'location/some_type/create', 'location/some_type/patch'
    ],
    canWriteExternalPersons: [
        'externalPerson/some_type/create', 'externalPerson/some_type/patch'
    ],
    canWriteExternalOrganizations: [
        'externalOrganization/some_type/create',
        'externalOrganization/some_type/patch'
    ],
    canWriteHelperSets: [ 'helperSet/create', 'helperSet/patch' ],
    canWritePersonnel: [ 'personnel/patch' ],
    undefined: [
        'custom-record-types/commit-settings',
        'custom-record-types/restore-field-definition',
        'custom-record-types/set-record-label-definition',
        'systemRole/create', 'systemRole/patch',
        'researchGroup/create', 'researchGroup/patch',
    ],
};
var allFlags = Object.keys(expected).filter(it => it !== 'undefined');

var createPermissions = ({ flags = [], hasRootAccess = false }) => (
    Permissions({
        hasRootAccess,
        researchGroupIds: [ 'group' ],
        rolesByResearchGroupId: { group: { state: (
            flags.reduce((acc, it) => ({ ...acc, [it]: true }), {})
        )}},
    })
);

// NOTE: permissions have to be checked before anything else, so either we get
// rejected or the handler goes on and fails at something different
var isRejected = async (type, permissions) => {
    var handler = findHandler(allHandlers, type);
    expect(handler, `handler for ${type}`).to.exist;

    var db = { collection: () => { throw new Error('reached db') }};
    try {
        await handler.checkAllowedAndPlausible({
            db, permissions, cache: {}, personnelId: 'someone',
            message: { type, payload: { id: 'some-id', props: {} }},
        });
    }
    catch (e) {
        return e.getInfo?.().statusCode === 403;
    }
    return false;
}

var findHandler = (handlers, type) => {
    for (var it of handlers) {
        var found = (
            it.allHandlers
            ? findHandler(it.allHandlers, type)
            : it.shouldRun({ type }) && it
        );
        if (found) {
            return found;
        }
    }
}

describe('write-permissions', function () {
    for (let [ flag, types ] of Object.entries(expected)) {
        let isRootOnly = flag === 'undefined';
        for (let type of types) {
            it(`${type} requires ${isRootOnly ? 'root' : flag}`, async () => {
                expect(await isRejected(type, createPermissions({
                    flags: allFlags.filter(it => it !== flag)
                }))).to.eql(true);

                expect(await isRejected(type, createPermissions(
                    isRootOnly ? { hasRootAccess: true } : { flags: [ flag ]}
                ))).to.eql(false);
            });
        }
    }
});

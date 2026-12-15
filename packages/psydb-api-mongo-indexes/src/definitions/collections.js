'use strict';
var allSchemaCreators = require('@mpieva/psydb-schema-creators');
var names = require('../names');

// collections whose records get a sequenceNumber via open-channel
// (generic record handlers and the subject/personnel/age-frame handlers
// in psydb-api-message-handlers); records of other collections have
// no sequenceNumber, and a unique index there would fail as every
// missing value counts as null
// NOTE: experimentOperatorTeam is a GenericRecordHandler too but uses
// dispatchProps() instead of open-channel, so it has no sequenceNumber
var SEQUENCE_NUMBER_COLLECTIONS = [
    'ageFrame',
    'experimentVariant',
    'externalOrganization',
    'externalPerson',
    'helperSet',
    'location',
    'personnel',
    'researchGroup',
    'study',
    'studyTopic',
    'subject',
    'subjectSelector',
    'systemRole',
];

// NOTE: same as psydb-api-lib/src/fetch-records-by-filter/utils.js
var getCollectionMeta = (collection) => {
    var meta = allSchemaCreators[collection];
    if (!meta || meta.collection !== collection) {
        throw new Error(`unknown collection "${collection}"`);
    }
    return meta;
}

var listSchemaCollections = () => (
    Object.keys(allSchemaCreators)
    .filter(key => allSchemaCreators[key].collection === key)
    .sort()
);

var getSequenceNumberIndexes = () => (
    SEQUENCE_NUMBER_COLLECTIONS.map(collection => {
        // NOTE: open-channel passes recordType for collections with
        // custom types, sequence numbers are counted per type then
        var withType = !!getCollectionMeta(collection).hasCustomTypes;
        return {
            collection,
            key: {
                ...(withType && { type: 1 }),
                sequenceNumber: 1
            },
            options: {
                unique: true,
                name: names.sequenceNumber({ withType }),
            },
        }
    })
);

// psydb-api-lib/src/fetch-records-by-filter; created for every schema
// collection since fetchRecordsByFilter() can be called for any of
// them and its count query hints the count index
var getFetchRecordsByFilterIndexes = () => {
    var out = [];
    for (var collection of listSchemaCollections()) {
        var { hasSubChannels, hasCustomTypes } = getCollectionMeta(collection);
        var statePath = hasSubChannels ? 'scientific.state' : 'state';

        var searchKey = ({ withType }) => ({
            sequenceNumber: 1,
            isDummy: 1,
            ...(withType && { type: 1 }),
            [`${statePath}.internals.isRemoved`]: 1,
            [`${statePath}.systemPermissions.isHidden`]: 1,
        });

        out.push({
            collection,
            key: searchKey({ withType: false }),
            options: { name: names.search({ withType: false }) },
        });
        if (hasCustomTypes) {
            out.push({
                collection,
                key: searchKey({ withType: true }),
                options: { name: names.search({ withType: true }) },
            });
        }

        // FIXME: create-count-index used to check "!hasNoAccessRights"
        // (the function, not its result), so the
        // accessRightsByResearchGroup.researchGroupId key was never
        // part of this index; kept like that for now
        out.push({
            collection,
            key: {
                type: 1,
                isDummy: 1,
                [`${statePath}.internals.isRemoved`]: 1,
                [`${statePath}.systemPermissions.isHidden`]: 1,
            },
            options: { name: names.count() },
        });
    }
    return out;
}

var getCollectionIndexes = () => [
    ...getSequenceNumberIndexes(),
    ...getFetchRecordsByFilterIndexes(),
];

module.exports = getCollectionIndexes;
module.exports.listSchemaCollections = listSchemaCollections;
module.exports.getCollectionMeta = getCollectionMeta;
module.exports.SEQUENCE_NUMBER_COLLECTIONS = SEQUENCE_NUMBER_COLLECTIONS;

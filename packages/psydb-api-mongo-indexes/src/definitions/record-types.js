'use strict';
var { convertPointerToPath } = require('@mpieva/psydb-core-utils');
var {
    convertCRTRecordToSettings,
    findCRTAgeFrameField,
} = require('@mpieva/psydb-common-lib');

var names = require('../names');
var sortCollation = require('../sort-collation');
var {
    listSchemaCollections,
    getCollectionMeta,
} = require('./collections');

// indexes that depend on the custom record types in the database;
// these change at runtime, so createMissingIndexes() also runs after
// custom-record-types/* messages (see psydb-api/src/endpoints/event)
var getRecordTypeIndexes = async ({ db }) => {
    var crts = await (
        db.collection('customRecordType')
        .find({}, { projection: { events: false }})
        .toArray()
    );

    return [
        ...getSortIndexes({ crts }),
        ...getAgeFrameIndexes({ crts }),
    ];
}

// fetch-records-by-filter sorts by the requested sort path or by the
// first display field; tables and option lists show the display fields,
// so those are the paths that can be sorted by
var getSortIndexes = ({ crts }) => {
    var pathsByCollection = {};
    var add = (collection, displayField) => {
        // NOTE: some schema metadata lists contain holes
        // (e.g. studyConsentDoc staticDisplayFields)
        if (!displayField) {
            return;
        }
        var { systemType, pointer, dataPointer } = displayField;
        var p = pointer || dataPointer;
        if (!p) {
            return;
        }
        var path = convertPointerToPath(p);
        // NOTE: _id_ always exists and the server refuses a collated
        // index on _id unless the collection itself is collated
        if (path === '_id') {
            return;
        }
        var paths = pathsByCollection[collection] = (
            pathsByCollection[collection] || new Set()
        );
        paths.add(path);
        // NOTE: see "Address" hotfix in fetch-records-by-filter
        if (systemType === 'Address') {
            paths.add(`${path}.street`);
        }
    }

    for (var collection of listSchemaCollections()) {
        var {
            staticDisplayFields = [],
            availableStaticDisplayFields = [],
        } = getCollectionMeta(collection);

        for (var it of [ ...staticDisplayFields, ...availableStaticDisplayFields ]) {
            add(collection, it);
        }
    }

    for (var crt of crts) {
        var { collection, state = {} } = crt;
        var {
            tableDisplayFields = [],
            optionListDisplayFields = [],
        } = state;

        for (var it of [ ...tableDisplayFields, ...optionListDisplayFields ]) {
            add(collection, it);
        }
    }

    var out = [];
    for (var collection of Object.keys(pathsByCollection).sort()) {
        for (var path of [ ...pathsByCollection[collection] ].sort()) {
            out.push({
                collection,
                key: { [path]: 1 },
                options: { name: names.sort(path), collation: sortCollation },
                // NOTE: only for performance; when the collection is out
                // of indexes these are skipped
                isOptional: true,
            });
        }
    }
    return out;
}

// search-subjects-testable sorts subjects by their age frame field
// and hints this index
var getAgeFrameIndexes = ({ crts }) => {
    var paths = new Set();
    for (var crt of crts) {
        if (crt.collection !== 'subject') {
            continue;
        }
        var pointer = findCRTAgeFrameField(convertCRTRecordToSettings(crt));
        if (pointer) {
            paths.add(convertPointerToPath(pointer));
        }
    }

    return [ ...paths ].sort().map(path => ({
        collection: 'subject',
        key: { [path]: 1 },
        options: { name: names.ageFrame(path) },
    }));
}

module.exports = getRecordTypeIndexes;

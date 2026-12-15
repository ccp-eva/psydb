'use strict';
var getStaticIndexes = require('./definitions/static');
var getCollectionIndexes = require('./definitions/collections');
var getRecordTypeIndexes = require('./definitions/record-types');

// mongodb allows 64 indexes per collection (including _id_)
var MAX_INDEXES_PER_COLLECTION = 64;

var defaultLog = {
    info: (...args) => console.log('[psydb indexes]', ...args),
    warn: (...args) => console.warn('[psydb indexes]', ...args),
};

var getIndexDefinitions = async ({ db }) => [
    ...getStaticIndexes(),
    ...getCollectionIndexes(),
    ...(await getRecordTypeIndexes({ db })),
];

// creates every index of getIndexDefinitions() that doesnt exist yet
// (by name); existing indexes are not touched, so an index whose
// definition changed needs a migration that drops it
var createMissingIndexes = async (bag) => {
    var { db, log = defaultLog } = bag;

    var definitions = await getIndexDefinitions({ db });
    var byCollection = {};
    for (var it of definitions) {
        (byCollection[it.collection] = byCollection[it.collection] || [])
        .push(it);
    }

    var existingCollections = new Set(
        (await db.listCollections({}, { nameOnly: true }).toArray())
        .map(it => it.name)
    );

    var created = [];
    var skipped = [];
    for (var collection of Object.keys(byCollection).sort()) {
        var existingNames = (
            existingCollections.has(collection)
            ? (await db.collection(collection).indexes()).map(it => it.name)
            : [ '_id_' ]
        );

        var missing = byCollection[collection].filter(it => (
            !existingNames.includes(it.options.name)
        ));
        // NOTE: required ones first so optional ones are what gets
        // skipped when the collection runs out of indexes
        missing.sort((a, b) => (!!a.isOptional) - (!!b.isOptional));

        var available = MAX_INDEXES_PER_COLLECTION - existingNames.length;
        for (var it of missing) {
            var label = `${collection}.${it.options.name}`;
            if (available <= 0) {
                if (!it.isOptional) {
                    throw new Error(
                        `cannot create required index ${label}: collection`
                        + ` has ${MAX_INDEXES_PER_COLLECTION} indexes already`
                    );
                }
                skipped.push(label);
                continue;
            }

            try {
                await db.collection(collection).createIndex(
                    it.key, it.options
                );
            }
            catch (error) {
                error.message = (
                    `creating index ${label} failed: ${error.message}`
                );
                throw error;
            }
            created.push(label);
            available -= 1;
        }
    }

    if (created.length) {
        log.info(`created ${created.length} indexes:`, created.join(', '));
    }
    if (skipped.length) {
        log.warn(
            `skipped ${skipped.length} optional indexes`
            + ` (${MAX_INDEXES_PER_COLLECTION} per collection):`,
            skipped.join(', ')
        );
    }

    return { created, skipped };
}

module.exports = createMissingIndexes;
module.exports.getIndexDefinitions = getIndexDefinitions;

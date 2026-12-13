'use strict';

var listUserCollections = async (db) => {
    var collections = await (
        db.listCollections({}, { nameOnly: false }).toArray()
    );
    return collections.filter(it => (
        it.type !== 'view' && !it.name.startsWith('system.')
    ));
}

module.exports = listUserCollections;

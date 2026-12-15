'use strict';

// TODO: indexes are currently created on demand by the endpoints/handlers
// (all named v4_*); move the static ones here so they exist before the
// api starts serving requests
var createMissingIndexes = async (context) => {
}

module.exports = createMissingIndexes;

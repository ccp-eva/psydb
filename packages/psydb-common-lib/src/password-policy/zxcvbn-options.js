'use strict';
// NOTE: ui and api must score passwords identically, otherwise the meter
// could say "good" while the api rejects the password; so both build
// their zxcvbn instance from these options;
// the modules are passed in so the ui can load them lazily
var createZxcvbnOptions = ({ common, en, de, language = 'en' }) => ({
    translations: language === 'de' ? de.translations : en.translations,
    graphs: common.adjacencyGraphs,
    dictionary: {
        ...common.dictionary,
        ...en.dictionary,
        ...de.dictionary,
    },
    useLevenshteinDistance: true,
});

module.exports = createZxcvbnOptions;

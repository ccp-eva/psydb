'use strict';
// NOTE: server side entry; binds zxcvbn (~2.5mb, ~50mb heap once loaded);
// the ui should use ./check.js directly
var check = require('./check');
var createZxcvbnOptions = require('./zxcvbn-options');

var zxcvbn = undefined;
var getZxcvbn = () => {
    if (!zxcvbn) {
        var { ZxcvbnFactory } = require('@zxcvbn-ts/core');
        zxcvbn = new ZxcvbnFactory(createZxcvbnOptions({
            common: require('@zxcvbn-ts/language-common'),
            en: require('@zxcvbn-ts/language-en'),
            de: require('@zxcvbn-ts/language-de'),
        }));
    }
    return zxcvbn;
}

// NOTE: options.context: { firstname, lastname, emails }
var checkPasswordStrength = (password, options = {}) => {
    var { context, siteWords, ...pass } = options;

    var errors = check.checkPasswordStrength(password, pass);
    if (errors.length > 0) {
        return errors;
    }

    var { score } = getZxcvbn().check(
        typeof password === 'string' ? password : '',
        check.gatherUserInputs(context, siteWords)
    );
    return check.checkPasswordStrength(password, { ...pass, score });
}

module.exports = {
    ...check,
    checkPasswordStrength,
};

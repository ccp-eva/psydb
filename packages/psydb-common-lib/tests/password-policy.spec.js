'use strict';
var { expect } = require('chai');
var { checkPasswordStrength } = require('../src/password-policy');

var codes = (errors) => errors.map(it => it.code);

describe('password-policy/checkPasswordStrength()', () => {
    var context = {
        firstname: 'Anna',
        lastname: 'Müller',
        emails: [{ email: 'anna.mueller@example.org', isPrimary: true }],
    };

    it('accepts passphrases and random passwords', () => {
        for (var pw of [
            'correct horse battery',
            'tropical-otter-71',
            'otter-anna-lunar-kettle',
            'qx7#vb2k!m',
        ]) {
            expect(checkPasswordStrength(pw, { context })).to.eql([], pw);
        }
    });

    it('rejects easily guessable passwords via zxcvbn score', () => {
        for (var pw of [
            '', 'Xk9#mQ2v', 'password1234', 'aaaaaaaaaaaaaa',
            'abcdefghijklm', 'Hallo123Welt', 'Montag-Dienstag',
            'Gartenhaus2023',
        ]) {
            expect(codes(checkPasswordStrength(pw))).to.eql(
                [ 'too-guessable' ], pw
            );
        }
        expect(checkPasswordStrength('Hallo123Welt', { minScore: 2 }))
            .to.eql([]);
    });

    it('uses name and email as known words', () => {
        expect(codes(checkPasswordStrength('anna-mueller-1990', { context })))
            .to.eql([ 'too-guessable' ]);
    });

    it('rejects passwords over 72 bytes without scoring them', () => {
        var pw = 'tropical-otter-' + 'ä'.repeat(30); // 15 + 60 bytes
        expect(checkPasswordStrength(pw)).to.eql([
            { code: 'too-long', maxBytes: 72 }
        ]);
    });

    it('handles non-string input', () => {
        expect(codes(checkPasswordStrength(undefined))).to.eql([
            'too-guessable'
        ]);
    });

    it('ui variant (./check) uses a given score', () => {
        var check = require('../src/password-policy/check');
        expect(check.checkPasswordStrength('tropical-otter-71')).to.eql([]);
        expect(check.checkPasswordStrength('tropical-otter-71', { score: 2 }))
            .to.eql([{ code: 'too-guessable', score: 2, minScore: 3 }]);
        expect(check.checkPasswordStrength('tropical-otter-71', { score: 3 }))
            .to.eql([]);
    });
});

'use strict';
var { expect } = require('chai');
var totp = require('../src/two-factor-auth/totp');

describe('two-factor-auth/totp', function () {
    // see RFC 6238 Appendix B; last 6 of the 8 digits
    var secret = totp.encodeBase32(Buffer.from('12345678901234567890'));
    var vectors = [
        [ 59, '287082' ],
        [ 1111111109, '081804' ],
        [ 1111111111, '050471' ],
        [ 1234567890, '005924' ],
        [ 2000000000, '279037' ],
        [ 20000000000, '353130' ],
    ];

    it('matches rfc test vectors', function () {
        for (var [ seconds, code ] of vectors) {
            var now = new Date(seconds * 1000);
            expect(
                totp.generateCode({ secret, step: totp.getStep(now) })
            ).to.eql(code);
            expect(
                totp.findMatchingStep({ secret, code, now })
            ).to.eql(totp.getStep(now));
        }
    });

    it('tolerates one step but not more', function () {
        var at = (s) => totp.findMatchingStep({
            secret, code: '081804', now: new Date(s * 1000)
        });
        // code is valid from 1111111080 until 1111111109
        expect(at(1111111139)).to.eql(37037036);
        expect(at(1111111050)).to.eql(37037036);
        expect(at(1111111140)).to.eql(undefined);
        expect(at(1111111049)).to.eql(undefined);
    });
});

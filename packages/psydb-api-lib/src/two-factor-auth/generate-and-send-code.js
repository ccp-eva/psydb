'use strict';
var debug = require('debug')('psydb:api-lib:two-factor-auth');
var crypto = require('crypto');
var nodemailer = require('nodemailer');

var { range } = require('@mpieva/psydb-core-utils');
var config = require('@mpieva/psydb-api-config');
var withRetracedErrors = require('../with-retraced-errors');

var CODE_LIFETIME_MS = 10 * 60 * 1000;

var generateAndSendCode = async (bag) => {
    var { db, personnelId, recipientEmail } = bag;
    
    var code = range(6).map(R10).join('');
    debug('code:', code);

    await withRetracedErrors(
        db.collection('twoFactorAuthCodes').updateOne(
            { personnelId },
            { $set: {
                personnelId,
                code,
                expiresAt: new Date(Date.now() + CODE_LIFETIME_MS)
            }},
            { upsert:  true }
        )
    );
    
    try {
        if (recipientEmail) {
            var { senderEmail, ...transportConfig } = config.smtp;
            var transport = nodemailer.createTransport({
                ...transportConfig
            });

            await transport.sendMail({
                from: senderEmail,
                to: recipientEmail,
                subject: `PsyDB - Two-Factor Code: ${code}`,
                text: `Code: ${code}`,
            })
        }
        debug('mail send to:', recipientEmail);
    }
    catch (e) {
        console.error('Could not send 2FA mail:', e.message);
    }
}

var R10 = () => crypto.randomInt(0, 10);

module.exports = generateAndSendCode;

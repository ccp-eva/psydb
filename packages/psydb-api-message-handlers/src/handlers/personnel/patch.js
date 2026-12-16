'use strict';
var ejson = require('@cdxoo/tiny-ejson');
var config = require('@mpieva/psydb-api-config');

var allSchemaCreators = require('@mpieva/psydb-schema-creators');

var {
    ApiError,
    createInitialChannelState,
    pathifyProps,
    validateOrThrow,
} = require('@mpieva/psydb-api-lib');

var GenericRecordHandler = require('../../lib/generic-record-handler');
var isProtectedRootAccount = require('../../lib/is-protected-root-account');
var {
    destructureMessage,
    openChannel,
    createRecordPropMessages,
    dispatchRecordPropMessages,
} = require('../../lib/generic-record-handler-utils');

// NOTE: access ends immediately when log-in gets disabled, so users would lock
// themselves out; when its the only root user nobody could undo that
var verifyOwnLoginStaysEnabled = async (context) => {
    var { db, message, personnelId } = context;
    var { id, props } = message.payload;

    if (
        props.scientific?.canLogIn !== false
        || String(id) !== String(personnelId)
    ) {
        return;
    }

    var record = await db.collection('personnel').findOne(
        { _id: personnelId },
        { projection: { 'scientific.state.canLogIn': true }}
    );
    if (record?.scientific.state.canLogIn) {
        throw new ApiError(400, 'CannotDisableOwnLogin');
    }
}

// NOTE: root users can still change their own emails
// while they are restricted to a research group
var verifyRootCredentialsUnchanged = async (context) => {
    var { db, message, permissions, personnelId } = context;
    var { id, props } = message.payload;

    if (String(id) === String(personnelId)) {
        return;
    }

    var record = await db.collection('personnel').findOne(
        { _id: id },
        { projection: {
            'scientific.state.hasRootAccess': true,
            'scientific.state.canLogIn': true,
            'gdpr.state.emails': true,
        }}
    );
    if (!record || !isProtectedRootAccount({ record, permissions })) {
        return;
    }

    var { emails } = props.gdpr || {};
    var { canLogIn } = props.scientific || {};

    var normalize = (emails = []) => JSON.stringify(
        emails.map(it => [ it.email, !!it.isPrimary ]).sort()
    );
    var isEmailChanged = (
        emails !== undefined
        && normalize(emails) !== normalize(record.gdpr.state.emails)
    );
    var isCanLogInChanged = (
        canLogIn !== undefined
        && canLogIn !== !!record.scientific.state.canLogIn
    );
    if (isEmailChanged || isCanLogInChanged) {
        throw new ApiError(403);
    }
}

module.exports = GenericRecordHandler({
    collection: 'personnel',
    op: 'patch',
    checkSchema: async (context) => {
        var { db, message, permissions } = context;
        var { RecordMessage } = allSchemaCreators['personnel'];

        var canAllowLogin = permissions.hasFlag('canAllowLogin');
        var isRoot = permissions.isRoot();

        var schema = RecordMessage({
            op: 'patch',
            enableCanLogIn: canAllowLogin,
            enableHasRootAccess: isRoot,
        });

        validateOrThrow({
            schema,
            payload: message
        });
    },
    checkAllowedAndPlausible: async (context) => {
        await GenericRecordHandler.checkAllowedAndPlausible(context);
        await verifyOwnLoginStaysEnabled(context);
        await verifyRootCredentialsUnchanged(context);
    },
    triggerSystemEvents: async (options) => {
        var {
            db, rohrpost, personnelId,
            message, cache, dispatchProps
        } = options;

        var destructured = destructureMessage({ message });

        var channel = await openChannel({
            db,
            rohrpost,
            ...destructured
        });
        
        var { props, collection } = destructured;

        await dispatchProps({
            collection,
            channel,
            subChannelKey: 'gdpr',
            props: props.gdpr,
        });

        await dispatchProps({
            collection,
            channel,
            subChannelKey: 'scientific',
            props: props.scientific,
        });
    },
});

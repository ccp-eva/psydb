'use strict';

// NOTE: staff who can edit other accounts must not be able to take over the
// account of a root user, e.g. by setting the password, changing the
// email that 2fa codes are sent to, or resetting the authenticator;
// they must not be able to lock root users out either
var isProtectedRootAccount = ({ record, permissions }) => (
    !!record.scientific.state.hasRootAccess && !permissions.isRoot()
);

module.exports = isProtectedRootAccount;

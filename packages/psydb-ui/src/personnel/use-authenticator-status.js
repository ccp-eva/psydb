import { useUIConfig } from '@mpieva/psydb-ui-contexts';
import { useFetch, usePermissions } from '@mpieva/psydb-ui-hooks';

// isEnrolled stays undefined while loading or when the request failed
export const useAuthenticatorStatus = ({ id, revision }) => {
    var config = useUIConfig();
    var permissions = usePermissions();

    var canView = (
        !!config.twoFactorAuth?.authenticator?.isEnabled
        && permissions.hasFlag('canSetPersonnelPassword')
    );

    var [ didFetch, fetched ] = useFetch((agent) => (
        canView
        ? agent.getAxios().get(`/api/personnel/${id}/authenticator-status`)
        : undefined
    ), [ id, canView, revision ]);

    return { canView, isEnrolled: fetched.data?.isEnrolled };
}

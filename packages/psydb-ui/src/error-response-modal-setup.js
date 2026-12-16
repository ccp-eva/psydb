import React, { useContext } from 'react';
import { AgentContext } from '@mpieva/psydb-ui-contexts';
import { useModalReducer } from '@mpieva/psydb-ui-hooks';
import { ErrorResponseModal } from '@mpieva/psydb-ui-lib';
import { useSignInAgain, SignInAgainModal } from './sign-in-again';

const ErrorResponseModalSetup = (ps) => {
    var agent = useContext(AgentContext);
    var errorResponseModal = useModalReducer();
    var signInAgain = useSignInAgain();

    if (agent.getAxios().interceptors.response.handlers.length === 0) {
        var axios = agent.getAxios();
        axios.interceptors.response.use(
            (response) => {
                var { status, data } = response;
                //var { disableErrorModal } = config; // XXX
                var disableErrorModal = false;

                // XXX: i feel that this is a hack
                if (data?.remoteErrors?.length > 0 && !disableErrorModal) {
                    errorResponseModal.handleShow(response);
                }
                return response
            },
            (error) => {
                var { config, response } = error;
                var { status } = response;
                var { disableErrorModal } = config;

                console.log('axios error', status);

                // NOTE: not signed in (anymore) or 2fa is missing; in both
                // cases the request was not processed, so its safe to repeat
                if ([ 401, 801 ].includes(status) && !config.isRepeated) {
                    return signInAgain.waitForSignIn({ status }).then(
                        () => axios.request({ ...config, isRepeated: true }),
                        () => { throw error; }
                    );
                }
                
                if (response && !disableErrorModal) {
                    errorResponseModal.handleShow(response);
                    throw error;
                }
                else {
                    if (disableErrorModal === true) {
                        throw error;
                    }
                    else {
                        var codes = (
                            Array.isArray(disableErrorModal)
                            ? disableErrorModal
                            : [ disableErrorModal ]
                        );
                        if (codes.includes(status)) {
                            throw error;
                        }
                        else {
                            errorResponseModal.handleShow(response);
                            throw error;
                        }
                    }
                }
            }
        );
    }

    return (
        <>
            <WrappedErrorResponseModal
                { ...errorResponseModal.passthrough }
            />
            <SignInAgainModal { ...signInAgain.passthrough } />
        </>
    )
}

const WrappedErrorResponseModal = (ps) => {
    var { modalPayloadData: apiError, ...downstream } = ps;
    if (!apiError) {
        return null;
    }
    return (
        <ErrorResponseModal
            { ...downstream }
            errorResponse={ apiError }
        />
    )
}

export default ErrorResponseModalSetup;

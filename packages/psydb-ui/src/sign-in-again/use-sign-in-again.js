import { useRef } from 'react';
import { useModalReducer } from '@mpieva/psydb-ui-hooks';

// requests that failed because the session has ended are put on hold via
// waitForSignIn() and continue when the user signed in again
export const useSignInAgain = () => {
    var modal = useModalReducer();
    // NOTE: the agent is recreated on every render of the app, and requests
    // of older ones might still be running; thus this needs to be a ref
    var waiting = useRef([]);

    var waitForSignIn = ({ status }) => new Promise((resolve, reject) => {
        waiting.current.push({ resolve, reject });
        if (waiting.current.length === 1) {
            modal.handleShow({ status });
        }
    });

    var finish = (key) => () => {
        var items = waiting.current;
        waiting.current = [];
        modal.handleHide();
        items.forEach(it => it[key]());
    };

    return {
        waitForSignIn,
        passthrough: {
            ...modal.passthrough,
            onSignedIn: finish('resolve'),
            onHide: finish('reject'),
        }
    };
}

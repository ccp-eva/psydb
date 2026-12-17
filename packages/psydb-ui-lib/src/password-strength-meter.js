import React, { useEffect, useMemo, useState } from 'react';
import { useI18N, useUIConfig } from '@mpieva/psydb-ui-contexts';
import {
    checkPasswordStrength,
    gatherUserInputs,
} from '@mpieva/psydb-common-lib/src/password-policy/check';
import createZxcvbnOptions from '@mpieva/psydb-common-lib/src/password-policy/zxcvbn-options';

import { translatePasswordPolicyError } from './password-policy-messages';

// NOTE: zxcvbn and its dictionaries are ~2.5mb unpacked; they are loaded
// in a separate chunk only when a meter is rendered for the first time
var factoryPromises = {};
var loadZxcvbn = (language) => {
    if (!factoryPromises[language]) {
        var promise = Promise.all([
            import(/* webpackChunkName: "zxcvbn" */ '@zxcvbn-ts/core'),
            import(/* webpackChunkName: "zxcvbn" */ '@zxcvbn-ts/language-common'),
            import(/* webpackChunkName: "zxcvbn" */ '@zxcvbn-ts/language-en'),
            import(/* webpackChunkName: "zxcvbn" */ '@zxcvbn-ts/language-de'),
        ]).then(([ core, common, en, de ]) => (
            new core.ZxcvbnFactory(createZxcvbnOptions({
                common, en, de, language
            }))
        ));
        // NOTE: allow retrying e.g. after a network hiccup
        promise.catch(() => { delete factoryPromises[language] });
        factoryPromises[language] = promise;
    }
    return factoryPromises[language];
}

var LABELS = [ 'Very weak', 'Weak', 'Fair', 'Good', 'Strong' ];
var COLORS = [
    'bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'
];

// NOTE: policy errors are hard requirements (the api rejects them),
// including a zxcvbn score below minScore; zxcvbn's warning and
// suggestions are advice on how to improve the password
export const PasswordStrengthMeter = (ps) => {
    var { password = '', context, className = '' } = ps;

    var [{ translate, language }] = useI18N();
    var config = useUIConfig();
    var { minScore } = config?.passwordPolicy || {};
    var isCheckDisabled = !!config?.dangerously_disablePasswordStrengthCheck;

    var [ zxcvbn, setZxcvbn ] = useState();
    useEffect(() => {
        var isMounted = true;
        loadZxcvbn(language).then(
            (factory) => { isMounted && setZxcvbn(factory) },
            (e) => { console.error('could not load zxcvbn', e) }
        );
        return () => { isMounted = false };
    }, [ language ]);

    var userInputs = gatherUserInputs(context);
    var userInputsKey = userInputs.join('\n');

    var result = useMemo(() => (
        (zxcvbn && password)
        ? zxcvbn.check(password, userInputs)
        : undefined
    ), [ zxcvbn, password, userInputsKey ]);

    var policyErrors = checkPasswordStrength(password, {
        ...(minScore !== undefined && { minScore }),
        // NOTE: api then only checks the length limit
        ...(!isCheckDisabled && { score: result?.score }),
    });

    var disabledNotice = isCheckDisabled && (
        <div className='text-danger mb-1'>
            <b>{ translate(
                'Password strength check is disabled (development only).'
            )}</b>
        </div>
    );

    if (!password) {
        return (
            <div className={ `text-muted small mb-3 ${className}` }>
                { disabledNotice }
                { translate(
                    'Long passphrases of several words are easy to remember and hard to guess.'
                )}
            </div>
        );
    }

    var score = result ? result.score : 0;
    if (policyErrors.length > 0) {
        score = Math.min(score, 1);
    }

    var { warning, suggestions = [] } = result?.feedback || {};

    return (
        <div className={ `small mb-3 ${className}` }>
            { disabledNotice }
            <div
                className='d-flex mb-1'
                role='meter'
                aria-label={ translate('Password strength') }
                aria-valuemin={ 0 }
                aria-valuemax={ 4 }
                aria-valuenow={ score }
                aria-valuetext={ translate(LABELS[score]) }
            >
                { [ 1, 2, 3, 4 ].map(it => (
                    <div
                        key={ it }
                        className={
                            'flex-grow-1 rounded '
                            + (score >= it ? COLORS[score] : 'bg-light border')
                        }
                        style={{ height: '6px', marginRight: '4px' }}
                    />
                ))}
            </div>
            <div className='mb-1'>
                { translate('Password strength') }:
                { ' ' }
                <b>{ result ? translate(LABELS[score]) : '…' }</b>
            </div>
            { policyErrors.length > 0 && (
                <ul className='text-danger pl-3 mb-1'>
                    { policyErrors.map((it, ix) => (
                        <li key={ ix }>
                            { translatePasswordPolicyError(it, translate) }
                        </li>
                    ))}
                </ul>
            )}
            { (warning || suggestions.length > 0) && (
                <ul className='text-muted pl-3 mb-0'>
                    { warning && <li>{ warning }</li> }
                    { suggestions.map((it, ix) => (
                        <li key={ ix }>{ it }</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

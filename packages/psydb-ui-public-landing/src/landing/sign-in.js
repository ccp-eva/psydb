import React, { useState } from 'react';
import { useUIConfig, useI18N } from '@mpieva/psydb-ui-contexts';
import { AsyncButton, SmallFormFooter } from '@mpieva/psydb-ui-layout';
import { useWriteRequest } from '@mpieva/psydb-ui-hooks';
import { DefaultForm, Fields } from '@mpieva/psydb-ui-lib';

import PublicLayout from './public-layout';

const SignIn = (ps) => {
    var {
        Layout = PublicLayout,
        initialEmail = '',
        authResponseStatus,
        onSuccessfulUpdate,
        onFailedUpdate
    } = ps;

    var [{ translate }] = useI18N(); 

    var write = useWriteRequest((agent, formData) => {
        return agent.post('/api/sign-in', formData)
    }, { 
        onSuccessfulUpdate,
        onFailedUpdate,
    });

    var hasError = ([400, 401].includes(authResponseStatus));
    var initialValues = {
        email: initialEmail,
        password: '',
    }
    return (
        <Layout>
            <DefaultForm
                useAjvAsync
                ajvErrorInstancePathPrefix = ''
                initialValues={ initialValues }
                onSubmit={ write.exec }
                extraOKStatusCodes={[ 801, 803 ]}
            >
                {(formikProps) => (
                    <SignInFormBody
                        hasError={ hasError }
                        isTransmitting={ write.isTransmitting }
                    />
                )}
            </DefaultForm>
        </Layout>
    )
}

const SignInFormBody = (ps) => {
    var { isTransmitting, hasError } = ps;
    var [{ translate }] = useI18N(); 
    
    return (
        <>
            <Fields.Email
                label={ translate('E-Mail') }
                dataXPath='$.email'
            />
            <Fields.Password
                label={ translate('Password') }
                dataXPath='$.password'
            />
            <SmallFormFooter extraClassName='pt-2'>
                <AsyncButton type='submit' isTransmitting={ isTransmitting }>
                    { translate('Sign In') }
                </AsyncButton>
                { hasError && (
                    <span className='text-danger'>
                        { translate('Invalid authentication data!') }
                    </span>
                )}
            </SmallFormFooter>
        </>
    )
}
export default SignIn

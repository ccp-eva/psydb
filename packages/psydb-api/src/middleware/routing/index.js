'use strict';
var compose = require('koa-compose'),
    KoaRouter = require('koa-router'),
    withKoaBody = require('koa-body'),

    withSelfAuth = require('../self-auth'),
    withPermissions = require('../permissions'),
    
    init = require('../../init-endpoint'),
    endpoints = require('../../endpoints/');

var endpoints_SPLIT = require('@mpieva/psydb-api-endpoints');
var inline = require('@cdxoo/inline-string');

var { withPostStages, withGetStages } = require('./stage-helpers');

var addCRTSettingsRoutes = require('./add-crt-settings-routes');
var addPersonnelRoutes = require('./add-personnel-routes');

var addStudyRoutes = require('./add-study-routes');
var addStudyConsentTemplateRoutes = require('./add-study-consent-template-routes');
var addStudyEmailMetaTemplateRoutes = require('./add-study-email-meta-template-routes');
var addStudyConsentFormRoutes = require('./add-study-consent-form-routes');
var addStudyConsentDocRoutes = require('./add-study-consent-doc-routes');

var addSubjectRoutes = require('./add-subject-routes');
var addSubjectContactHistoryRoutes = require('./add-subject-contact-history-routes');

var addExperimentRoutes = require('./add-experiment-routes');
var addLocationRoutes = require('./add-location-routes');
var addCSVImportRoutes = require('./add-csv-import-routes');
var addAuditRoutes = require('./add-audit-routes');

var addWKPRCCSVExportRoutes = require('./add-wkprc-csv-export-routes');

var createRouting = (bag = {}) => {
    var { prefix = '/' } = bag;

    var router = KoaRouter({
        prefix: prefix.replace(/\/$/, ''),
    });

    router.get('/init-ui', endpoints.publicInitUI);

    router.post('/sign-in', withKoaBody(), endpoints.publicSignIn);
    router.post('/sign-out', endpoints.publicSignOut);
    

    router.get('/two-factor-code/status', endpoints.twoFactorCode.status);
    router.post('/two-factor-code/match',
        withKoaBody(), endpoints.twoFactorCode.match
    );
    router.post('/two-factor-code/resend',
        withKoaBody(), endpoints.twoFactorCode.resend
    );

    // NOTE: session is checked in the endpoints, since setup/confirm
    // are also used while signing in
    router.get('/two-factor-authenticator/status',
        endpoints.twoFactorAuthenticator.status
    );
    router.post('/two-factor-authenticator/setup',
        withKoaBody(), endpoints.twoFactorAuthenticator.setup
    );
    router.post('/two-factor-authenticator/confirm',
        withKoaBody(), endpoints.twoFactorAuthenticator.confirm
    );
    router.post('/two-factor-authenticator/remove',
        withKoaBody(), endpoints.twoFactorAuthenticator.remove
    );

    router.get('/init', init);

    // /api/foo/?apiKey=asdasdads
    router.post('/',
        withSelfAuth({
            enableApiKeyAuth: true
        }),
        withPermissions(),
        withKoaBody(),
        endpoints.event()
    );

    // FIXME: split this? any better options?
    // FIXME: nesting routers breaks consistency with our index
    router.use('/metadata',
        //withSelfAuth(),
        ...endpoints.metadata({ middleware: [
            withSelfAuth(),
            withPermissions(),
        ]})
    );

    router.get('/self', ...withGetStages({
        endpoint: endpoints.self.account,
        enableApiKeyAuth: true,
    }));

    router.get('/self/research-groups',
        withSelfAuth(),
        withPermissions(),
        endpoints.self.researchGroups
    )

    router.get('/self/available-research-groups',
        withSelfAuth(),
        withPermissions(),
        endpoints.self.availableResearchGroups
    )


    router.get('/read/:collectionName/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints.read
    );

    router.get('/read/:collectionName/:recordType/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints.read
    );

    router.post('/search-in-field',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.searchInField
    );

    router.post('/search',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.search
    );

    router.post('/helperSet/list', ...withPostStages({
        endpoint: endpoints_SPLIT.helperSet.list,
        enableApiKeyAuth: true,
    }));
    router.post('/helperSetItem/list', ...withPostStages({
        endpoint: endpoints_SPLIT.helperSetItem.list,
        enableApiKeyAuth: true,
    }));

    router.post('/search-export',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.searchExport
    );

    /*router.get('/available-test-locations-for-study/:studyId/:locationRecordTypeId',
        withSelfAuth(),
        withPermissions(),
        endpoints.special.availableTestLocationsForStudy
    );*/

    router.get('/experiment-operator-teams-for-study/:studyId',
        withSelfAuth(),
        withPermissions(),
        endpoints.special.experimentOperatorTeamsForStudy
    );

    router.post(
        '/participated-subjects-for-study',
        ...withPostStages({
            endpoint: endpoints.special.participatedSubjectsForStudy
        })
    );

    router.post(
        '/participated-studies-for-subject',
        ...withPostStages({
            endpoint: endpoints.special.participatedStudiesForSubject
        })
    );

    router.post(
        '/study-location-reservation-calendar',
        ...withPostStages({
            endpoint: endpoints.special.studyLocationReservationCalendar
        })
    )

    router.post(
        '/reservable-location-time-table',
        ...withPostStages({
            endpoint: endpoints.special.reservableLocationTimeTable
        })
    )

    router.get(
        inline`
            /study-away-team-reservation-calendar
            /:start
            /:end
            /:studyId
        `,
        withSelfAuth(),
        withPermissions(),
        endpoints.special.studyAwayTeamReservationCalendar
    );

    router.post('/testable-subject-types-for-studies',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.testableSubjectTypesForStudies
    );

    router.post('/selection-settings-for-subject-type-and-studies',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.selectionSettingsForSubjectTypeAndStudies
    );

    router.post(
        '/search-subjects-testable/inhouse',
        ...withPostStages({
            endpoint: endpoints.special.searchSubjectsTestableInhouse
        })
    );

    router.post(
        '/search-subjects-testable/away-team',
        ...withPostStages({
            endpoint: endpoints.special.searchSubjectsTestableViaAwayTeam
        })
    );

    router.post(
        '/search-subjects-testable/online-video-call',
        ...withPostStages({
            endpoint: endpoints.special.searchSubjectsTestableInOnlineVideoCall
        })
    );

    router.post(
        '/search-subjects-testable/online-survey',
        ...withPostStages({
            endpoint: endpoints.special.searchSubjectsTestableInOnlineSurvey
        })
    );

    router.post(
        '/search-studies-testable-for-subject',
        ...withPostStages({
            endpoint: endpoints.special.searchStudiesTestableForSubject
        })
    );

    router.post('/invite-confirmation-list',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.inviteConfirmationList
    );

    router.post('/reception-calendar',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.receptionCalendar
    );

    router.post('/experiment/invite-calendar',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints_SPLIT.experiment.inviteCalendar
    );

    router.post('/location-experiment-calendar',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints_SPLIT.experiment.awayCalendar
    );

    router.post('/selectable-studies',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.selectableStudies
    );

    router.post('/selectable-studies-for-calendar',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.selectableStudiesForCalendar
    );

    router.get('/subject-type-data-for-study/:studyId',
        withSelfAuth(),
        withPermissions(),
        endpoints.special.subjectTypeDataForStudy
    );

    router.get('/extended-experiment-data/:experimentType/:experimentId',
        withSelfAuth(),
        withPermissions(),
        endpoints.special.extendedExperimentData
    );

    //router.post('/experiment-postprocessing',
    //    withSelfAuth(),
    //    withPermissions(),
    //    withKoaBody(),
    //    endpoints.special.experimentPostprocessing
    //);

    router.post('/experiment-variants',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.experimentVariants
    );

    router.post('/experiment-variant-settings',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.experimentVariantSettings
    );

    router.post('/subject-selectors',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.subjectSelectors
    );

    router.post('/age-frames',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.ageFrames
    );

    router.post('/study-topic-tree',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.studyTopicTree
    );

    router.post('/search-studies-for-exclusion',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.searchStudiesForExclusion
    );

    router.post('/extended-search/subjects',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.extendedSearch.subjects
    );
    router.post('/extended-search/studies',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.extendedSearch.studies
    );

    router.post('/extended-search-export/subject',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.extendedSearchExport.subject
    );

    router.post('/extended-search-export/study',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.extendedSearchExport.study
    );

    router.get('/reverse-refs/:collection',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.reverseRefs
    );
    
    router.get('/subject-reverse-refs/:id',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.subjectReverseRefs
    );
    
    router.get('/location-reverse-refs/:id',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.locationReverseRefs
    );
    
    router.get('/helper-set-pre-remove-info/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints.special.helperSetPreRemoveInfo
    );

    router.get('/record-reverse-refs/:collection/:id',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.special.reverseRefs
    );

    router.get('/custom-record-type/pre-remove-info/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints.customRecordType.preRemoveInfo
    );

    router.post('/custom-record-type/list-available', ...withPostStages({
        endpoint: endpoints.customRecordType.listAvailable
    }));
    
    router.get('/experiment-variant/pre-remove-info/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints_SPLIT.experimentVariant.preRemoveInfo
    );
    
    router.get('/experiment-variant-setting/pre-remove-info/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints_SPLIT.experimentVariantSetting.preRemoveInfo
    );


    router.post('/ops-team/related-experiments',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.opsTeam.relatedExperiments
    );



    // NOTE: subjectGroup.search is currently unused, the UI uses the
    // generic '/search' endpoint instead; path below is also wrong
    // FIXME
    //router.post('/api-key/search', ...withPostStages({
    //    endpoint: endpoints_SPLIT.subjectGroup.search
    //}));
    router.get('/subject-group/pre-remove-info/:id',
        withSelfAuth(),
        withPermissions(),
        endpoints_SPLIT.subjectGroup.preRemoveInfo
    );

    router.post('/location/related-experiments',
        withSelfAuth(),
        withPermissions(),
        withKoaBody(),
        endpoints.location.relatedExperiments
    );

    router.post('/apiKey/search', ...withPostStages({
        endpoint: endpoints_SPLIT.apiKey.search
    }));

    router.get('/channel-history/:channelId',
        withSelfAuth(),
        withPermissions(),
        endpoints.channelHistory
    );



    router.post('/file/upload',
        withSelfAuth(),
        withPermissions(),
        endpoints_SPLIT.file.upload
    );
    router.post('/file/read', ...withPostStages({
        endpoint: endpoints_SPLIT.file.read
    }));
    router.get('/file/download', ...withGetStages({
        endpoint: endpoints_SPLIT.file.download,
    }));
    

    
    router.post('/statistics/study', ...withPostStages({
            endpoint: endpoints.statistics.study
    }));

    router.post('/researchGroup/search-metadata', ...withPostStages({
        endpoint: endpoints.researchGroup.searchMetadata
    }));

    
    router.post('/experiment/read', ...withPostStages({
        endpoint: endpoints_SPLIT.experiment.read
    }));
    router.post('/experiment/read-spooled', ...withPostStages({
        endpoint: endpoints_SPLIT.experiment.readSpooled
    }));

    // XXX
    //router.post('/fixed-event-details', ...withPostStages({
    //    endpoint: endpoints.temp_fixesChecker.fixedEventDetails
    //}));
    //router.post('/fixed-add-event-list', ...withPostStages({
    //    endpoint: endpoints.temp_fixesChecker.fixedAddEventList
    //}));
    //router.post('/fixed-import-event-list', ...withPostStages({
    //    endpoint: endpoints.temp_fixesChecker.fixedImportEventList
    //}));
    //router.post('/fixed-patch-event-list', ...withPostStages({
    //    endpoint: endpoints.temp_fixesChecker.fixedPatchEventList
    //}));

    addCRTSettingsRoutes({ router });
    addPersonnelRoutes({ router });
    
    addStudyRoutes({ router });
    addStudyConsentTemplateRoutes({ router });
    addStudyEmailMetaTemplateRoutes({ router });
    addStudyConsentFormRoutes({ router });
    addStudyConsentDocRoutes({ router });

    addSubjectRoutes({ router });
    addSubjectContactHistoryRoutes({ router });

    addExperimentRoutes({ router });
    addLocationRoutes({ router });
    addCSVImportRoutes({ router });
    addAuditRoutes({ router });
    
    addWKPRCCSVExportRoutes({ router });

    return compose([
        router.routes(),
        router.allowedMethods(),
    ]);
    
}

module.exports = createRouting;

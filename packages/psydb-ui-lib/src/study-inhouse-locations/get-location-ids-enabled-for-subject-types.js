// NOTE: a location is enabled when it is part of the settings
// of every given subject type; subject types without any setting
// are ignored (same as the check in experiment/move-* api handlers)
const getLocationIdsEnabledForSubjectTypes = (bag) => {
    var { settingRecords, subjectTypeKeys } = bag;

    var locationIdsOf = (settings) => settings.reduce((acc, it) => ([
        ...acc, ...it.state.locations.map(loc => loc.locationId)
    ]), []);

    var enabled = locationIdsOf(settingRecords);
    for (var key of subjectTypeKeys) {
        var settings = settingRecords.filter(it => (
            it.state.subjectTypeKey === key
        ));
        if (settings.length > 0) {
            var idsForType = locationIdsOf(settings);
            enabled = enabled.filter(id => idsForType.includes(id));
        }
    }

    return enabled;
}

export default getLocationIdsEnabledForSubjectTypes;

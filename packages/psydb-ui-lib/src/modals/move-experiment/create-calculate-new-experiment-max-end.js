import getNewExperimentMaxEnd from '../../study-inhouse-locations/location-time-table/utils/get-new-experiment-max-end';

const createCalculateNewExperimentMaxEnd = (currentExperimentId) => (bag) => (
    getNewExperimentMaxEnd({ ...bag, currentExperimentId })
);

export default createCalculateNewExperimentMaxEnd;

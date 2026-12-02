const { createFrequency } = require('../domain/frequency');
const { FrequencyError, BusGroupNotFoundError, FrequencyValidationError } = require('../domain/frequency-error');

function createFrequencyUseCase({ repository, busGroupQueries }) {
  return async (input, actor) => {
    if (!actor || actor.role !== 'COOPERATIVE_ADMIN') {
      const error = new FrequencyError('FORBIDDEN');
      error.name = 'FrequencyError';
      throw error;
    }
    if (!actor.cooperative_id) {
      const error = new FrequencyError('FORBIDDEN');
      error.name = 'FrequencyError';
      throw error;
    }
    let frequencyData;
    if (input?.origin_canton_code !== undefined || input?.destination_canton_code !== undefined) {
      const { origin_canton_code, destination_canton_code, ...fields } = input;
      if (typeof origin_canton_code !== 'string' || typeof destination_canton_code !== 'string') {
        throw new FrequencyValidationError();
      }
      const cantons = await repository.findCantons([origin_canton_code, destination_canton_code]);
      const origin = cantons.get(origin_canton_code);
      const destination = cantons.get(destination_canton_code);
      if (!origin || !destination) throw new FrequencyValidationError();
      frequencyData = {
        ...createFrequency({ ...fields, origin, destination }),
        origin_canton_code,
        destination_canton_code,
      };
    } else {
      frequencyData = createFrequency(input);
    }
    const busGroup = await busGroupQueries.findById(
      frequencyData.bus_group_id,
      actor.cooperative_id,
    );
    if (!busGroup) throw new BusGroupNotFoundError();
    return repository.create(actor.cooperative_id, frequencyData);
  };
}

module.exports = createFrequencyUseCase;
module.exports.FrequencyError = require('../domain/frequency-error').FrequencyError;

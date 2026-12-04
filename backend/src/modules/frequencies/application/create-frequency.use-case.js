const { createFrequency } = require('../domain/frequency');
const {
  FrequencyError,
  BusGroupNotFoundError,
  FrequencyValidationError,
} = require('../domain/frequency-error');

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
    const stopCodes = input?.stop_canton_codes;
    if (
      input?.origin_canton_code !== undefined ||
      input?.destination_canton_code !== undefined ||
      stopCodes !== undefined
    ) {
      const { origin_canton_code, destination_canton_code, stop_canton_codes, ...fields } = input;
      if (typeof origin_canton_code !== 'string' || typeof destination_canton_code !== 'string') {
        throw new FrequencyValidationError();
      }
      if (
        stop_canton_codes !== undefined &&
        (!Array.isArray(stop_canton_codes) ||
          stop_canton_codes.some((code) => typeof code !== 'string'))
      )
        throw new FrequencyValidationError();
      const codes = [origin_canton_code, ...(stop_canton_codes ?? []), destination_canton_code];
      if (new Set(codes).size !== codes.length) throw new FrequencyValidationError();
      const cantons = await repository.findCantons(codes);
      if (codes.some((code) => !cantons.has(code))) throw new FrequencyValidationError();
      // Los códigos son la fuente de los nombres. Se admite el contrato anterior de paradas de texto.
      if (stop_canton_codes !== undefined) {
        fields.stops = stop_canton_codes.map((code) => cantons.get(code));
      }
      const origin = cantons.get(origin_canton_code);
      const destination = cantons.get(destination_canton_code);
      if (!origin || !destination) throw new FrequencyValidationError();
      frequencyData = {
        ...createFrequency({ ...fields, origin, destination }),
        origin_canton_code,
        destination_canton_code,
        ...(stop_canton_codes !== undefined && { stop_canton_codes }),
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

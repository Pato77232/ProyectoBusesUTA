const { FrequencyError, FrequencyValidationError } = require('../domain/frequency-error');
const schedule = require('../domain/frequency-schedule');
module.exports =
  ({ repository }) =>
  async (id, input, actor) => {
    if (actor?.role !== 'COOPERATIVE_ADMIN' || !actor.cooperative_id)
      throw new FrequencyError('FORBIDDEN');
    if (!input || Object.keys(input).some((key) => !['arrival_time', 'stop_times'].includes(key)))
      throw new FrequencyValidationError();
    const frequency = await repository.findById(actor.cooperative_id, id);
    const value = schedule(
      frequency.departure_time,
      input.arrival_time,
      input.stop_times ?? [],
      frequency.stops.length,
    );
    return repository.setSchedule(actor.cooperative_id, id, value);
  };

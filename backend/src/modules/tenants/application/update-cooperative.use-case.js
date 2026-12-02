const CooperativeError = require('../domain/cooperative-error');
const { createCooperativeUpdateData } = require('../domain/cooperative');

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

module.exports =
  ({ repository }) =>
  async (id, input, actor) => {
    if (actor?.role !== 'SYSTEM_ADMIN') throw new CooperativeError('FORBIDDEN');
    if (typeof id !== 'string' || !UUID.test(id))
      throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    const data = createCooperativeUpdateData(input);
    const cooperative = await repository.update(id, data);
    if (!cooperative) throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    return cooperative;
  };

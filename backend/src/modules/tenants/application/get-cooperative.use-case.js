const CooperativeError = require('../domain/cooperative-error');

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

module.exports =
  ({ repository }) =>
  async (id, actor) => {
    if (actor?.role !== 'SYSTEM_ADMIN') throw new CooperativeError('FORBIDDEN');
    if (typeof id !== 'string' || !UUID.test(id))
      throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    const cooperative = await repository.findById(id);
    if (!cooperative) throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    return cooperative;
  };

const CooperativeError = require('../domain/cooperative-error');

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const STATUSES = new Set(['ACTIVE', 'INACTIVE']);

module.exports =
  ({ repository }) =>
  async (id, input, actor) => {
    if (actor?.role !== 'SYSTEM_ADMIN') throw new CooperativeError('FORBIDDEN');
    if (typeof id !== 'string' || !UUID.test(id))
      throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).length !== 1 ||
      !STATUSES.has(input.status)
    )
      throw new CooperativeError('VALIDATION_ERROR', 'status');
    const result = await repository.setStatus(id, input.status);
    if (!result) throw new CooperativeError('COOPERATIVE_NOT_FOUND');
    return result;
  };

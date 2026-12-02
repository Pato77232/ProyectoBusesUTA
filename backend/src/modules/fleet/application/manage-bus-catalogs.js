const { kind, id, data, BusCatalogError } = require('../domain/bus-catalog');
function authorize(actor, write = false) {
  if (
    !(write ? ['SYSTEM_ADMIN'] : ['SYSTEM_ADMIN', 'COOPERATIVE_ADMIN']).includes(actor?.role) ||
    (actor.role === 'COOPERATIVE_ADMIN' && !actor.cooperative_id)
  )
    throw new BusCatalogError('BUS_CATALOG_FORBIDDEN');
}
module.exports = function manageBusCatalogs({ repository }) {
  return {
    async list(type, query, actor) {
      authorize(actor);
      if (Object.keys(query).length) throw new BusCatalogError();
      return repository.list(kind(type), actor.role !== 'SYSTEM_ADMIN');
    },
    async create(type, input, actor) {
      authorize(actor, true);
      return repository.create(kind(type), data(input));
    },
    async update(type, key, input, actor) {
      authorize(actor, true);
      return repository.update(kind(type), id(key), data(input, true));
    },
  };
};

const BusGroupError = require('../domain/bus-group-error');

function listBusGroups({ repository }) {
  return async (actor) => {
    if (!['COOPERATIVE_ADMIN', 'CLERK'].includes(actor?.role) || !actor?.cooperative_id) {
      throw new BusGroupError('FORBIDDEN');
    }
    return repository.listByCooperative(actor.cooperative_id);
  };
}

module.exports = listBusGroups;
module.exports.BusGroupError = BusGroupError;

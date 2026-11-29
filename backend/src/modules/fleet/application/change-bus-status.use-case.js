const {
  BusNotFoundError,
  assertBusQueryActor,
  isBusIdentifier,
} = require('../domain/bus-query-error');
const { readBusStatusChange } = require('../domain/bus-status');

/** FLEET-11: activa o inactiva un bus de la cooperativa del administrador autenticado. */
function changeBusStatus({ repository }) {
  return async ({ busId, input }, actor) => {
    const cooperativeId = assertBusQueryActor(actor);
    if (!isBusIdentifier(busId)) throw new BusNotFoundError();
    const status = readBusStatusChange(input);
    const bus = await repository.updateStatus(busId, cooperativeId, status);
    if (!bus) throw new BusNotFoundError();
    return bus;
  };
}

module.exports = changeBusStatus;

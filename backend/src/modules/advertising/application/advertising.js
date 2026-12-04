const DomainError = require('../../../shared/errors/domain-error');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (message, code, status) => {
  throw new DomainError(message, code, status);
};
function id(value) {
  if (typeof value !== 'string' || !UUID.test(value))
    fail('Identificador inválido.', 'ADVERTISING_INVALID', 400);
  return value;
}
function owner(actor) {
  if (actor?.role !== 'COOPERATIVE_ADMIN') fail('Acceso no permitido.', 'FORBIDDEN', 403);
  return id(actor.cooperative_id);
}
function result(value) {
  if (value.status === 'TRIP_UNAVAILABLE')
    fail('El viaje ya no está disponible para patrocinar.', 'ADVERTISING_TRIP_UNAVAILABLE', 409);
  if (value.status === 'NOT_FOUND')
    fail('No se encontró el registro.', 'ADVERTISING_NOT_FOUND', 404);
  if (value.status === 'NO_CONTRACT')
    fail('La cooperativa no tiene un acuerdo registrado.', 'ADVERTISING_NO_CONTRACT', 409);
  if (value.status === 'QUOTA_FULL')
    fail('El cupo mensual está completo.', 'ADVERTISING_QUOTA_FULL', 409);
  if (value.status === 'ALREADY_ACTIVE')
    fail('La ruta ya está patrocinada este mes.', 'ADVERTISING_DUPLICATE', 409);
  if (value.status === 'QUOTA_TOO_LOW')
    fail(
      `Desactiva ${value.excess} ruta(s) antes de reducir el cupo.`,
      'ADVERTISING_QUOTA_TOO_LOW',
      409,
    );
  return value;
}
module.exports = (repository, plannedTrips) => ({
  async options(actor) {
    return { trips: await plannedTrips.list(owner(actor)) };
  },
  async setContract(cooperativeId, input, actor) {
    if (actor?.role !== 'SYSTEM_ADMIN') fail('Acceso no permitido.', 'FORBIDDEN', 403);
    if (
      !input ||
      Object.keys(input).some((k) => !['quota', 'reference'].includes(k)) ||
      !Number.isSafeInteger(input.quota) ||
      input.quota < 0 ||
      input.quota > 10000 ||
      (input.reference !== null &&
        input.reference !== undefined &&
        (typeof input.reference !== 'string' || input.reference.length > 500))
    )
      fail('Cupo o referencia inválidos.', 'ADVERTISING_INVALID', 400);
    return result(
      await repository.setContract({
        cooperativeId: id(cooperativeId),
        actorId: id(actor.id),
        quota: input.quota,
        reference: input.reference?.trim() || null,
      }),
    );
  },
  async getContract(cooperativeId, actor) {
    if (actor?.role !== 'SYSTEM_ADMIN') fail('Acceso no permitido.', 'FORBIDDEN', 403);
    return repository.list(id(cooperativeId));
  },
  async list(actor) {
    return repository.list(owner(actor));
  },
  async activate(input, actor) {
    const cooperativeId = owner(actor);
    if (!input || Object.keys(input).some((k) => k !== 'tripId'))
      fail('Selecciona un viaje planificado.', 'ADVERTISING_INVALID', 400);
    const trips = await plannedTrips.list(cooperativeId, id(input.tripId));
    const selected = trips.find((trip) => trip.tripId === input.tripId);
    if (!selected)
      fail('El viaje ya no está disponible para patrocinar.', 'ADVERTISING_TRIP_UNAVAILABLE', 409);
    return result(
      await repository.activate({
        cooperativeId,
        actorId: id(actor.id),
        ...selected,
      }),
    );
  },
  async deactivate(adId, actor) {
    return result(await repository.deactivate({ cooperativeId: owner(actor), id: id(adId) }));
  },
});

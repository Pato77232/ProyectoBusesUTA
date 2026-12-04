const { TripOperationError } = require('../../domain/errors/trip-operation-errors');
const { RouteSheetNotFoundError } = require('../../domain/errors/route-sheet-errors');
const { assertAssignable, tripStatus } = require('../../domain/services/trip-operation-rules');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value) => typeof value === 'string' && UUID.test(value);
const withStatus = (trip) => ({ ...trip, status: tripStatus(trip.operation) });

// CRF-000030 T1c: el administrador asigna un chofer a cada viaje de su hoja de ruta.
function manageTripDriversUseCases({ tripOperationRepository, now = () => new Date() }) {
  async function findAssignableTrip({ tripId, cooperativeId }) {
    if (!isUuid(tripId)) throw new TripOperationError('TRIP_NOT_FOUND');
    const trip = await tripOperationRepository.findTrip({
      tripId: tripId.toLowerCase(),
      cooperativeId,
    });
    if (!trip) throw new TripOperationError('TRIP_NOT_FOUND');
    assertAssignable({ trip, operation: trip.operation, now: now() });
    return trip;
  }

  return {
    async list({ routeSheetId, cooperativeId }) {
      if (!isUuid(routeSheetId)) throw new RouteSheetNotFoundError();
      const trips = await tripOperationRepository.listRouteSheetTrips({
        routeSheetId: routeSheetId.toLowerCase(),
        cooperativeId,
      });
      return {
        trips: trips.map(withStatus),
        drivers: await tripOperationRepository.listDrivers(cooperativeId),
      };
    },

    async assign({ tripId, cooperativeId, assignedBy, body }) {
      const trip = await findAssignableTrip({ tripId, cooperativeId });
      if (!isUuid(body?.driverId)) throw new TripOperationError('DRIVER_NOT_FOUND');
      const saved = await tripOperationRepository.assignDriver({
        tripId: trip.id,
        cooperativeId,
        driverId: body.driverId.toLowerCase(),
        assignedBy,
      });
      if (!saved) throw new TripOperationError('DRIVER_NOT_FOUND');
      return withStatus(await tripOperationRepository.findTrip({ tripId: trip.id, cooperativeId }));
    },

    async unassign({ tripId, cooperativeId }) {
      const trip = await findAssignableTrip({ tripId, cooperativeId });
      await tripOperationRepository.unassignDriver({ tripId: trip.id, cooperativeId });
    },
  };
}

module.exports = manageTripDriversUseCases;

const { TripOperationError } = require('../../domain/errors/trip-operation-errors');
const {
  assertAssignedDriver,
  assertStartable,
  assertFinishable,
  tripStatus,
} = require('../../domain/services/trip-operation-rules');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// El panel conserva los viajes que llegaron en las últimas horas, para poder cerrarlos.
const RECENT_TRIPS_HOURS = 24;
const MS_PER_HOUR = 60 * 60 * 1000;

const withStatus = (trip) => ({ ...trip, status: tripStatus(trip.operation) });

// CRF-000030 T2/T3: el chofer ve sus viajes asignados, los inicia y los finaliza.
function operateDriverTripsUseCases({ tripOperationRepository, now = () => new Date() }) {
  async function ownTrip({ tripId, cooperativeId, driverId }) {
    if (typeof tripId !== 'string' || !UUID.test(tripId))
      throw new TripOperationError('TRIP_NOT_FOUND');
    const trip = await tripOperationRepository.findTrip({
      tripId: tripId.toLowerCase(),
      cooperativeId,
    });
    assertAssignedDriver({ trip, driverId });
    return trip;
  }

  const reload = async (identity, trip) =>
    withStatus(await ownTrip({ ...identity, tripId: trip.id }));

  return {
    async list({ cooperativeId, driverId }) {
      const since = new Date(now().getTime() - RECENT_TRIPS_HOURS * MS_PER_HOUR).toISOString();
      const trips = await tripOperationRepository.listDriverTrips({
        cooperativeId,
        driverId,
        since,
      });
      return trips.map(withStatus);
    },

    async start(identity) {
      const trip = await ownTrip(identity);
      const startedAt = now();
      assertStartable({ trip, operation: trip.operation, now: startedAt });
      const saved = await tripOperationRepository.startTrip({
        tripId: trip.id,
        cooperativeId: identity.cooperativeId,
        driverId: identity.driverId,
        startedAt: startedAt.toISOString(),
      });
      if (!saved) throw new TripOperationError('TRIP_ALREADY_STARTED');
      return reload(identity, trip);
    },

    async finish(identity) {
      const trip = await ownTrip(identity);
      assertFinishable({ operation: trip.operation });
      const saved = await tripOperationRepository.finishTrip({
        tripId: trip.id,
        cooperativeId: identity.cooperativeId,
        driverId: identity.driverId,
        finishedAt: now().toISOString(),
      });
      if (!saved) throw new TripOperationError('TRIP_ALREADY_FINISHED');
      return reload(identity, trip);
    },
  };
}

module.exports = operateDriverTripsUseCases;

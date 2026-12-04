const { tripStatus } = require('../domain/services/trip-operation-rules');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// CRF-000030 T4: lectura pública de los viajes publicados para otros módulos (Boletos).
// Un identificador que no es de un viaje publicado de la cooperativa devuelve null.
function createDriverTripQueries({ tripOperationRepository }) {
  async function find({ tripId, cooperativeId }) {
    if (typeof tripId !== 'string' || !UUID.test(tripId)) return null;
    return tripOperationRepository.findTrip({ tripId: tripId.toLowerCase(), cooperativeId });
  }
  return Object.freeze({
    /** Estado del viaje (SCHEDULED, IN_PROGRESS o FINISHED) o null. */
    async findStatus(input) {
      const trip = await find(input);
      return trip ? tripStatus(trip.operation) : null;
    },
    /** Viaje asignado al chofer con su estado, o null si no es suyo. */
    async findForDriver({ driverId, ...input }) {
      const trip = await find(input);
      if (!trip || trip.driverId !== driverId) return null;
      return Object.freeze({ tripId: trip.id, status: tripStatus(trip.operation) });
    },
    /** CRF-000030 T7: datos del viaje del chofer para su reporte, o null si no es suyo. */
    async findDetailForDriver({ driverId, ...input }) {
      const trip = await find(input);
      if (!trip || trip.driverId !== driverId) return null;
      return Object.freeze({
        tripId: trip.id,
        status: tripStatus(trip.operation),
        origin: trip.origin,
        destination: trip.destination,
        departureAt: trip.departureAt,
        arrivalAt: trip.arrivalAt,
        plate: trip.plate,
        driverEmail: trip.driverEmail,
        startedAt: trip.operation?.startedAt ?? null,
        finishedAt: trip.operation?.finishedAt ?? null,
      });
    },
  });
}

module.exports = createDriverTripQueries;

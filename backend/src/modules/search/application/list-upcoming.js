const request = require('../domain/upcoming-request');
const DomainError = require('../../../shared/errors/domain-error');
const { createTripImages } = require('./trip-identity');

// SEARCH-02: sin fecha se muestran los próximos días; la lista se acota y avisa si hay más.
const UPCOMING_DAYS = 7;
const UPCOMING_LIMIT = 50;

const unavailable = () => {
  throw new DomainError(
    'No se pudo comprobar la oferta de viajes. Inténtalo de nuevo.',
    'SEARCH_UNAVAILABLE',
    503,
  );
};

function validTrip(trip, cooperativeName) {
  return (
    typeof cooperativeName === 'string' &&
    cooperativeName.trim() &&
    trip.currency === 'USD' &&
    Number.isSafeInteger(trip.amountCents) &&
    trip.amountCents > 0 &&
    Number.isSafeInteger(trip.stopCount) &&
    trip.stopCount >= 0
  );
}

module.exports =
  ({ tripSearch, cooperativeQueries, busPhotos, sponsoredTripIds }) =>
  async (input) => {
    let query;
    try {
      query = request(input);
    } catch {
      throw new DomainError(
        'La fecha o la cooperativa indicadas no son válidas.',
        'SEARCH_INVALID',
        400,
      );
    }
    try {
      const result = await tripSearch.findUpcoming({
        ...query,
        days: UPCOMING_DAYS,
        limit: UPCOMING_LIMIT,
      });
      if (!Array.isArray(result?.trips) || typeof result.truncated !== 'boolean') unavailable();
      const cooperatives = await cooperativeQueries.findByIds([
        ...new Set(result.trips.map((t) => t.cooperativeId)),
      ]);
      if (!Array.isArray(cooperatives)) unavailable();
      const cooperativeById = new Map(
        cooperatives.map((cooperative) => [cooperative.id, cooperative]),
      );
      for (const trip of result.trips) {
        const cooperative = cooperativeById.get(trip.cooperativeId);
        if (!cooperative || !['ACTIVE', 'INACTIVE'].includes(cooperative.status)) unavailable();
      }
      const active = result.trips.filter(
        (trip) => cooperativeById.get(trip.cooperativeId).status === 'ACTIVE',
      );
      const sponsorSets = new Map();
      if (sponsoredTripIds) {
        for (const trip of active) {
          const key = JSON.stringify([trip.origin, trip.destination]);
          if (!sponsorSets.has(key))
            sponsorSets.set(key, new Set(await sponsoredTripIds(trip.origin, trip.destination)));
        }
      }
      const imageOf = await createTripImages({ busPhotos, trips: active, cooperatives });
      const trips = active.map((trip) => {
        const cooperativeName = cooperativeById.get(trip.cooperativeId).name;
        if (!validTrip(trip, cooperativeName)) unavailable();
        // Proyección explícita: ni asientos ni datos de compradores.
        return {
          ...(sponsoredTripIds && {
            sponsored: sponsorSets
              .get(JSON.stringify([trip.origin, trip.destination]))
              .has(trip.tripId),
          }),
          tripId: trip.tripId,
          cooperativeId: trip.cooperativeId,
          cooperativeName,
          fromPosition: trip.fromPosition,
          toPosition: trip.toPosition,
          boardingAt: trip.boardingAt,
          arrivalAt: trip.arrivalAt,
          origin: trip.origin,
          destination: trip.destination,
          stopCount: trip.stopCount,
          currency: 'USD',
          amountCents: trip.amountCents,
          image: imageOf(trip),
        };
      });
      trips.sort(
        (a, b) =>
          Date.parse(a.boardingAt) - Date.parse(b.boardingAt) || a.tripId.localeCompare(b.tripId),
      );
      return { trips, truncated: result.truncated, days: UPCOMING_DAYS };
    } catch (error) {
      if (error instanceof DomainError && error.code === 'SEARCH_UNAVAILABLE') throw error;
      unavailable();
    }
  };

module.exports.UPCOMING_DAYS = UPCOMING_DAYS;
module.exports.UPCOMING_LIMIT = UPCOMING_LIMIT;

const request = require('../domain/search-request');
const DomainError = require('../../../shared/errors/domain-error');
const { createTripImages } = require('./trip-identity');
const unavailable = () => {
  throw new DomainError(
    'No se pudo comprobar la oferta de viajes. Inténtalo de nuevo.',
    'SEARCH_UNAVAILABLE',
    503,
  );
};
module.exports =
  ({ tripSearch, cooperativeQueries, countAvailableSeats, busPhotos }) =>
  async (input) => {
    let query;
    try {
      query = request(input);
    } catch {
      throw new DomainError('Indica origen, destino y una fecha real.', 'SEARCH_INVALID', 400);
    }
    try {
      const result = await tripSearch.find(query);
      if (!Array.isArray(result?.trips) || typeof result.truncated !== 'boolean') unavailable();
      let candidates = result.trips;
      if (query.passengers !== undefined) {
        if (typeof countAvailableSeats !== 'function') unavailable();
        candidates = [];
        for (const trip of result.trips) {
          const availableSeats = await countAvailableSeats({
            tripId: trip.tripId,
            fromPosition: trip.fromPosition,
            toPosition: trip.toPosition,
          });
          if (!Number.isSafeInteger(availableSeats) || availableSeats < 0) unavailable();
          if (availableSeats >= query.passengers) candidates.push(trip);
        }
      }
      const cooperatives = await cooperativeQueries.findByIds([
        ...new Set(candidates.map((t) => t.cooperativeId)),
      ]);
      if (!Array.isArray(cooperatives)) unavailable();
      const names = new Map(cooperatives.map((c) => [c.id, c.name]));
      const imageOf = await createTripImages({ busPhotos, trips: candidates, cooperatives });
      const trips = candidates.map((trip) => {
        const cooperativeName = names.get(trip.cooperativeId);
        if (
          typeof cooperativeName !== 'string' ||
          !cooperativeName.trim() ||
          trip.currency !== 'USD' ||
          !Number.isSafeInteger(trip.amountCents) ||
          trip.amountCents <= 0
        )
          unavailable();
        // Proyección explícita: una extensión del proveedor no filtra asientos ni PII.
        return {
          tripId: trip.tripId,
          cooperativeId: trip.cooperativeId,
          cooperativeName,
          fromPosition: trip.fromPosition,
          toPosition: trip.toPosition,
          boardingAt: trip.boardingAt,
          arrivalAt: trip.arrivalAt,
          origin: trip.origin,
          destination: trip.destination,
          currency: 'USD',
          amountCents: trip.amountCents,
          image: imageOf(trip),
        };
      });
      trips.sort(
        (a, b) =>
          Date.parse(a.boardingAt) - Date.parse(b.boardingAt) || a.tripId.localeCompare(b.tripId),
      );
      return { trips, truncated: result.truncated };
    } catch {
      unavailable();
    }
  };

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
      const cooperativeById = new Map(
        cooperatives.map((cooperative) => [cooperative.id, cooperative]),
      );
      for (const trip of candidates) {
        const cooperative = cooperativeById.get(trip.cooperativeId);
        if (!cooperative || !['ACTIVE', 'INACTIVE'].includes(cooperative.status)) unavailable();
      }
      const active = candidates.filter(
        (trip) => cooperativeById.get(trip.cooperativeId).status === 'ACTIVE',
      );
      const imageOf = await createTripImages({ busPhotos, trips: active, cooperatives });
      const trips = active.map((trip) => {
        const cooperativeName = cooperativeById.get(trip.cooperativeId).name;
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
          ...(typeof trip.sponsored === 'boolean' && { sponsored: trip.sponsored }),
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
          Number(Boolean(b.sponsored)) - Number(Boolean(a.sponsored)) ||
          Date.parse(a.boardingAt) - Date.parse(b.boardingAt) ||
          a.tripId.localeCompare(b.tripId),
      );
      return { trips, truncated: result.truncated };
    } catch {
      unavailable();
    }
  };

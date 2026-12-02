// CRF-000062: imagen que identifica la cooperativa en cada resultado.
// Prioridad: foto principal del bus; si el bus no tiene fotos, logo de la cooperativa (C-14).
const { URLSearchParams } = require('node:url');
const { TRIP_IMAGE_KINDS } = require('../domain/trip-image-request');

const IMAGE_PATH = '/api/v1/trips';

function imageUrl(trip, kind) {
  const segment = new URLSearchParams({
    fromPosition: String(trip.fromPosition),
    toPosition: String(trip.toPosition),
  });
  return `${IMAGE_PATH}/${trip.tripId}/${TRIP_IMAGE_KINDS[kind]}?${segment}`;
}

/**
 * Buses con foto entre los viajes. La imagen es secundaria: si Fleet no responde, la búsqueda
 * sigue (riesgo del CCC: no bloquear la venta) y se recurre al logo o a nada.
 */
async function busesWithPhotos(busPhotos, trips) {
  if (typeof busPhotos?.findBusIdsWithPhotos !== 'function') return new Set();
  const buses = [
    ...new Map(
      trips
        .filter((trip) => typeof trip.busId === 'string')
        .map((trip) => [
          `${trip.cooperativeId}:${trip.busId}`,
          { busId: trip.busId, cooperativeId: trip.cooperativeId },
        ]),
    ).values(),
  ];
  try {
    const ids = await busPhotos.findBusIdsWithPhotos(buses);
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

function tripImage(trip, { photos, logos }) {
  if (photos.has(trip.busId)) return { kind: 'BUS_PHOTO', url: imageUrl(trip, 'BUS_PHOTO') };
  if (logos.has(trip.cooperativeId))
    return { kind: 'COOPERATIVE_LOGO', url: imageUrl(trip, 'COOPERATIVE_LOGO') };
  return null;
}

/** Prepara la función que asigna imagen a cada viaje de la lista. */
async function createTripImages({ busPhotos, trips, cooperatives }) {
  const photos = await busesWithPhotos(busPhotos, trips);
  const logos = new Set(cooperatives.filter((c) => c.has_logo === true).map((c) => c.id));
  return (trip) => tripImage(trip, { photos, logos });
}

module.exports = { createTripImages };

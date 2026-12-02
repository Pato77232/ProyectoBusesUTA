// CRF-000062: petición de la imagen pública de un viaje; solo viaje, tipo y tramo.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITION = /^\d{1,3}$/;
const QUERY_KEYS = ['fromPosition', 'toPosition'];

const TRIP_IMAGE_KINDS = Object.freeze({
  BUS_PHOTO: 'bus-photo',
  COOPERATIVE_LOGO: 'cooperative-logo',
});

class TripImageRequestError extends Error {
  constructor() {
    super('Petición de imagen inválida.');
    this.name = 'TripImageRequestError';
  }
}

function tripImageRequest({ tripId, kind, query }) {
  const keys = Object.keys(query ?? {});
  if (
    typeof tripId !== 'string' ||
    !UUID.test(tripId) ||
    !Object.values(TRIP_IMAGE_KINDS).includes(kind) ||
    keys.length !== QUERY_KEYS.length ||
    !QUERY_KEYS.every((key) => typeof query[key] === 'string' && POSITION.test(query[key]))
  )
    throw new TripImageRequestError();
  const fromPosition = Number(query.fromPosition);
  const toPosition = Number(query.toPosition);
  if (toPosition <= fromPosition) throw new TripImageRequestError();
  return Object.freeze({
    kind,
    segment: Object.freeze({ tripId: tripId.toLowerCase(), fromPosition, toPosition }),
  });
}

module.exports = { tripImageRequest, TripImageRequestError, TRIP_IMAGE_KINDS };

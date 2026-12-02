// CRF-000062: petición de la imagen pública de un viaje; solo viaje, tipo y tramo.
// CRF-000064: el mismo tramo identifica el viaje para consultar el detalle del bus.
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

/** Viaje y tramo públicos: UUID del viaje y exactamente fromPosition < toPosition. */
function tripSegment({ tripId, query }) {
  const keys = Object.keys(query ?? {});
  if (
    typeof tripId !== 'string' ||
    !UUID.test(tripId) ||
    keys.length !== QUERY_KEYS.length ||
    !QUERY_KEYS.every((key) => typeof query[key] === 'string' && POSITION.test(query[key]))
  )
    throw new TripImageRequestError();
  const fromPosition = Number(query.fromPosition);
  const toPosition = Number(query.toPosition);
  if (toPosition <= fromPosition) throw new TripImageRequestError();
  return Object.freeze({ tripId: tripId.toLowerCase(), fromPosition, toPosition });
}

function tripImageRequest({ tripId, kind, query }) {
  if (!Object.values(TRIP_IMAGE_KINDS).includes(kind)) throw new TripImageRequestError();
  return Object.freeze({ kind, segment: tripSegment({ tripId, query }) });
}

module.exports = { tripImageRequest, tripSegment, TripImageRequestError, TRIP_IMAGE_KINDS };

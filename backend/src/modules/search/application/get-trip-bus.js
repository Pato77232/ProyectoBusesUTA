// CRF-000064: datos públicos del bus de un viaje vendible en el tramo pedido.
const DomainError = require('../../../shared/errors/domain-error');
const { tripSegment } = require('../domain/trip-image-request');

const notFound = () =>
  new DomainError('No encontramos los datos del bus de este viaje.', 'TRIP_BUS_NOT_FOUND', 404);
const unavailable = () =>
  new DomainError(
    'No se pudieron cargar los datos del bus. Inténtalo de nuevo.',
    'SEARCH_UNAVAILABLE',
    503,
  );

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
const positiveInteger = (value) => Number.isSafeInteger(value) && value > 0;

/** Proyección explícita: solo lo que el pasajero puede ver del bus. */
function publicBus(bus) {
  const layout = bus?.seatLayout;
  if (
    !positiveInteger(bus?.unitNumber) ||
    !positiveInteger(bus.capacity) ||
    !text(bus.bodyworkBrand) ||
    !text(bus.color)
  )
    throw unavailable();
  return {
    unitNumber: bus.unitNumber,
    bodyworkBrand: text(bus.bodyworkBrand),
    chassisOption: text(bus.chassisOption),
    color: text(bus.color),
    capacity: bus.capacity,
    seatLayout: {
      name: text(layout?.name),
      arrangement: text(layout?.arrangement),
      decks: positiveInteger(layout?.decks) ? layout.decks : null,
    },
  };
}

module.exports =
  ({ tripSearch, busDetails }) =>
  async (input) => {
    let segment;
    try {
      segment = tripSegment(input);
    } catch {
      throw notFound();
    }
    let bus;
    try {
      const owner = await tripSearch.findOwner(segment);
      if (!owner) throw notFound();
      bus = await busDetails.findPublicDetails(owner);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw unavailable();
    }
    if (!bus) throw notFound();
    return { bus: publicBus(bus) };
  };

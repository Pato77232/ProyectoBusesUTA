const { calculateReadyAt } = require('../value-objects/scheduled-instant');
const { BusReplacementConflictError } = require('../errors/bus-replacement-errors');
const { CommercialTripSourceError } = require('../errors/commercial-trip-errors');

const interval = ({ departureAt, arrivalAt, preparationMinutes }) => ({
  start: Date.parse(departureAt),
  end: calculateReadyAt(Date.parse(arrivalAt), preparationMinutes),
});
const overlaps = (a, b) => a.start < b.end && b.start < a.end;
const localDateTime = (iso) =>
  new Date(Date.parse(iso) - 5 * 60 * 60_000).toISOString().slice(0, 16).replace('T', ' ');

// D1: cada asiento ocupado debe existir en el bus nuevo con el mismo número y categoría.
// Los asientos que coinciden conservan su identificador para que las reservas sigan válidas.
function mapInventory(current, target, occupiedSeatIds) {
  const currentById = new Map(current.seats.map((seat) => [seat.seatId, seat]));
  const currentByLabel = new Map(current.seats.map((seat) => [seat.label, seat]));
  const targetByLabel = new Map(target.seats.map((seat) => [seat.label, seat]));
  const missing = [];
  for (const seatId of occupiedSeatIds) {
    const seat = currentById.get(seatId);
    if (!seat) throw new CommercialTripSourceError();
    const candidate = targetByLabel.get(seat.label);
    if (!candidate || candidate.category !== seat.category) missing.push(seat.label);
  }
  const seats = target.seats.map((seat) => {
    const previous = currentByLabel.get(seat.label);
    const seatId = previous && previous.category === seat.category ? previous.seatId : seat.seatId;
    return Object.freeze({ ...seat, seatId });
  });
  if (new Set(seats.map((seat) => seat.seatId)).size !== seats.length)
    throw new CommercialTripSourceError();
  return {
    missing,
    snapshot: Object.freeze({ schemaVersion: 1, busId: target.busId, seats: Object.freeze(seats) }),
  };
}

// D2: salidas del bus averiado posteriores al instante de vigencia.
function selectAffectedTrips(trips, request) {
  const affected = trips
    .filter(
      (trip) =>
        trip.busId === request.fromBusId && Date.parse(trip.departureAt) > request.effectiveFromMs,
    )
    .sort((a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt));
  if (!affected.length)
    throw new BusReplacementConflictError(
      'BUS_REPLACEMENT_NO_TRIPS',
      'El bus averiado no tiene salidas en la hoja después de ese momento.',
    );
  return affected;
}

// D3: el bus nuevo no puede tener otra salida que se cruce, incluida su preparación.
function assertBusFree(affected, commitments) {
  const busy = commitments.map(interval);
  const clash = affected.find((trip) => busy.some((slot) => overlaps(interval(trip), slot)));
  if (clash)
    throw new BusReplacementConflictError(
      'BUS_REPLACEMENT_BUS_BUSY',
      `El bus de reemplazo ya tiene otra salida que se cruza con la de ${localDateTime(clash.departureAt)}.`,
    );
}

function planBusReplacement({ request, trips, occupiedByTrip, targetInventory, commitments }) {
  const affected = selectAffectedTrips(trips, request);
  assertBusFree(affected, commitments);
  const missing = new Set();
  const planned = affected.map((trip) => {
    const mapped = mapInventory(trip.snapshot, targetInventory, occupiedByTrip.get(trip.id) ?? []);
    mapped.missing.forEach((label) => missing.add(label));
    return Object.freeze({
      tripId: trip.id,
      fromBusId: trip.busId,
      departureAt: trip.departureAt,
      snapshot: mapped.snapshot,
    });
  });
  if (missing.size)
    throw new BusReplacementConflictError(
      'BUS_REPLACEMENT_SEATS_INCOMPATIBLE',
      `El bus de reemplazo no tiene, con la misma categoría, los asientos ocupados ${[...missing]
        .sort((a, b) => a - b)
        .join(', ')}.`,
    );
  return Object.freeze(planned);
}

module.exports = { planBusReplacement, mapInventory };

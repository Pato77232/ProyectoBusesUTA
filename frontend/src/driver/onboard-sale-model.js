// CRF-000030 T5: lectura y presentación de la venta a bordo del chofer.
const money = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
});

export const formatCents = (cents) => money.format(cents / 100);

function invalid() {
  throw new Error(
    "La respuesta de la venta a bordo no tiene un formato válido.",
  );
}

const position = (value) => Number.isSafeInteger(value) && value >= 0;

/** Paradas del viaje y tramos con precio, con su texto para el selector. */
export function readRoute(value) {
  const trip = value?.trip;
  if (
    typeof trip?.tripId !== "string" ||
    !Array.isArray(trip.routePoints) ||
    !Array.isArray(trip.segments)
  )
    invalid();
  const names = new Map();
  for (const point of trip.routePoints) {
    if (!position(point?.position) || typeof point.locationKey !== "string")
      invalid();
    names.set(point.position, point.locationKey);
  }
  const segments = trip.segments.map((segment) => {
    if (
      !names.has(segment?.fromPosition) ||
      !names.has(segment.toPosition) ||
      segment.fromPosition >= segment.toPosition ||
      !Number.isSafeInteger(segment.amountCents) ||
      segment.amountCents <= 0
    )
      invalid();
    return Object.freeze({
      fromPosition: segment.fromPosition,
      toPosition: segment.toPosition,
      label: `${names.get(segment.fromPosition)} → ${names.get(segment.toPosition)} · desde ${formatCents(segment.amountCents)}`,
    });
  });
  return Object.freeze({ tripId: trip.tripId, segments });
}

/** Asientos libres del tramo: el mapa da el número y la disponibilidad, el estado. */
export function freeSeats(mapResponse, availabilityResponse) {
  const map = mapResponse?.seats;
  const availability = availabilityResponse?.seats;
  if (!Array.isArray(map) || !Array.isArray(availability)) invalid();
  const available = new Set(
    availability
      .filter((seat) => seat?.status === "AVAILABLE")
      .map((seat) => seat.seatId),
  );
  return map
    .filter((seat) => available.has(seat?.seatId))
    .map((seat) => {
      if (typeof seat.seatId !== "string" || !Number.isSafeInteger(seat.label))
        invalid();
      return Object.freeze({ seatId: seat.seatId, label: seat.label });
    })
    .sort((a, b) => a.label - b.label);
}

/** Total a cobrar de la cotización (un asiento, sin descuentos). */
export function readQuote(value) {
  const total = value?.summary?.totals?.totalPriceCents;
  if (
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    typeof value.summaryRevision !== "string" ||
    !value.summaryRevision
  )
    invalid();
  return Object.freeze({
    totalCents: total,
    summaryRevision: value.summaryRevision,
  });
}

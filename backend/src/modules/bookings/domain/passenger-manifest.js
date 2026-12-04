const { BookingValidationError } = require('./booking-error');
const { createPassengerDetails } = require('./passenger-details');
const { rememberPassengerIndex, withPassengerField } = require('./passenger-fields');

const FIELDS = Object.freeze(['seatIds', 'passengers']);

function selectedSeats(seatIds) {
  if (!Array.isArray(seatIds) || seatIds.length === 0) throw new BookingValidationError();
  const seats = new Set();
  for (const seatId of seatIds) {
    if (typeof seatId !== 'string' || !seatId.trim() || seats.has(seatId.trim())) {
      throw new BookingValidationError();
    }
    seats.add(seatId.trim());
  }
  return seats;
}

// La correspondencia no sustituye la consulta de plantilla ni el bloqueo en PostgreSQL.
function createPassengerManifest(input, context) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((field) => !FIELDS.includes(field))
  ) {
    throw new BookingValidationError();
  }
  const seats = selectedSeats(input.seatIds);
  if (!Array.isArray(input.passengers) || input.passengers.length !== seats.size) {
    throw new BookingValidationError();
  }

  const passengers = new Map();
  const onboard =
    input.passengers.length > 0 &&
    Array.from(input.passengers).every(
      (passenger) =>
        passenger &&
        typeof passenger === 'object' &&
        !Array.isArray(passenger) &&
        passenger.kind === 'ONBOARD',
    );
  if (
    onboard &&
    input.passengers.some(
      (passenger) =>
        !passenger ||
        typeof passenger !== 'object' ||
        Array.isArray(passenger) ||
        Object.keys(passenger).length !== 2 ||
        !Object.hasOwn(passenger, 'seatId') ||
        !Object.hasOwn(passenger, 'kind'),
    )
  )
    throw new BookingValidationError();
  for (const [index, inputPassenger] of input.passengers.entries()) {
    // VALID-01: los errores llevan la posición del pasajero en el arreglo enviado.
    const passenger = onboard
      ? Object.freeze({ seatId: inputPassenger.seatId, kind: 'ONBOARD' })
      : rememberPassengerIndex(
          withPassengerField(index, () => createPassengerDetails(inputPassenger, context)),
          index,
        );
    if (!seats.has(passenger.seatId) || passengers.has(passenger.seatId)) {
      throw new BookingValidationError();
    }
    passengers.set(passenger.seatId, passenger);
  }
  return Object.freeze([...seats].map((seatId) => passengers.get(seatId)));
}

module.exports = { createPassengerManifest };

// FLEET-11: estado operativo del bus. Solo los buses activos se programan en hojas de ruta.
const BUS_STATUSES = Object.freeze(['ACTIVE', 'INACTIVE']);

class BusStatusValidationError extends Error {
  constructor() {
    super('Indica un estado válido para el bus: ACTIVE o INACTIVE.');
    this.name = 'BusStatusValidationError';
    this.code = 'BUS_STATUS_INVALID';
  }
}

/** Acepta solo `{ status }` con un estado conocido; cualquier otro campo es un error. */
function readBusStatusChange(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== 1 ||
    !BUS_STATUSES.includes(input.status)
  )
    throw new BusStatusValidationError();
  return input.status;
}

module.exports = { BUS_STATUSES, BusStatusValidationError, readBusStatusChange };

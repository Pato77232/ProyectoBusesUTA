const DomainError = require('./domain-error');

const HTTP_STATUS_NOT_FOUND = 404;
const HTTP_STATUS_CONFLICT = 409;

// CRF-000030: errores de la asignación de choferes y de la operación de viajes.
const MESSAGES = Object.freeze({
  TRIP_NOT_FOUND: [HTTP_STATUS_NOT_FOUND, 'El viaje no existe en tu cooperativa.'],
  DRIVER_NOT_FOUND: [HTTP_STATUS_NOT_FOUND, 'El chofer no existe en tu cooperativa.'],
  TRIP_ALREADY_STARTED: [HTTP_STATUS_CONFLICT, 'El viaje ya se inició; no se puede cambiar.'],
  TRIP_ALREADY_ENDED: [HTTP_STATUS_CONFLICT, 'El viaje ya llegó a su destino.'],
  TRIP_START_TOO_EARLY: [
    HTTP_STATUS_CONFLICT,
    'Todavía no puedes iniciar este viaje: se habilita poco antes de la salida.',
  ],
  TRIP_NOT_STARTED: [HTTP_STATUS_CONFLICT, 'El viaje todavía no se ha iniciado.'],
  TRIP_ALREADY_FINISHED: [HTTP_STATUS_CONFLICT, 'El viaje ya se finalizó.'],
});

class TripOperationError extends DomainError {
  constructor(code) {
    const [status, message] = MESSAGES[code] ?? MESSAGES.TRIP_NOT_FOUND;
    super(message, MESSAGES[code] ? code : 'TRIP_NOT_FOUND', status);
    this.name = 'TripOperationError';
  }
}

module.exports = { TripOperationError };

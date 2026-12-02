const DomainError = require('./domain-error');

const HTTP_STATUS_BAD_REQUEST = 400;
const HTTP_STATUS_NOT_FOUND = 404;
const HTTP_STATUS_CONFLICT = 409;

class BusReplacementValidationError extends DomainError {
  constructor(message) {
    super(message, 'BUS_REPLACEMENT_INVALID', HTTP_STATUS_BAD_REQUEST);
    this.name = 'BusReplacementValidationError';
  }
}

class BusReplacementBusNotFoundError extends DomainError {
  constructor() {
    super('El bus no existe en la cooperativa.', 'BUS_NOT_FOUND', HTTP_STATUS_NOT_FOUND);
    this.name = 'BusReplacementBusNotFoundError';
  }
}

class BusReplacementConflictError extends DomainError {
  constructor(code, message) {
    super(message, code, HTTP_STATUS_CONFLICT);
    this.name = 'BusReplacementConflictError';
  }
}

module.exports = {
  BusReplacementValidationError,
  BusReplacementBusNotFoundError,
  BusReplacementConflictError,
};

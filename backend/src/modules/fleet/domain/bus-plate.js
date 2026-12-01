const { BusRegistrationValidationError } = require('./bus-registration-error');

const REGISTRATION_PLATE = /^[A-Za-z]{3}-[0-9]{4}$/;
const BUS_PLATE_MESSAGE = 'Usa tres letras, guion y cuatro dígitos, por ejemplo ABC-1234.';

class BusPlateValidationError extends BusRegistrationValidationError {
  constructor() {
    super();
    this.name = 'BusPlateValidationError';
    this.code = 'BUS_PLATE_INVALID';
    this.field = 'plate';
    this.message = BUS_PLATE_MESSAGE;
  }
}

// C-16: valida entrada de alta; el normalizador interno conserva su contrato canónico.
function assertBusPlateFormat(plate) {
  if (typeof plate !== 'string' || !REGISTRATION_PLATE.test(plate.trim()))
    throw new BusPlateValidationError();
}

module.exports = { assertBusPlateFormat, BusPlateValidationError };

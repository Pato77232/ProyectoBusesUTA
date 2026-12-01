const { FrequencyValidationError } = require('./frequency-error');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Identificador estable de un grupo de buses, recibido desde una operación autenticada. */
function createBusGroupId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new FrequencyValidationError();
  return value.toLowerCase();
}

module.exports = { createBusGroupId };

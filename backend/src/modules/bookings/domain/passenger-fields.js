// VALID-01 (CRF-000011): ruta `passengers.N.campo` del error, con N la posición del pasajero
// en el arreglo enviado, para mostrar el mensaje junto a su campo.
const { BookingValidationError } = require('./booking-error');

const inputIndexes = new WeakMap();

function rememberPassengerIndex(passenger, index) {
  inputIndexes.set(passenger, index);
  return passenger;
}

function withPassengerField(index, action) {
  try {
    return action();
  } catch (error) {
    if (
      error instanceof BookingValidationError &&
      error.field &&
      !error.field.startsWith('passengers.') &&
      Number.isSafeInteger(index)
    )
      throw new BookingValidationError(`passengers.${index}.${error.field}`);
    throw error;
  }
}

/** Ejecuta `action` atribuyendo sus errores al pasajero validado por el manifiesto. */
function withManifestPassenger(passenger, action) {
  return withPassengerField(inputIndexes.get(passenger), action);
}

/** Ejecuta `action` y atribuye a `field` cualquier error de validación sin campo. */
function asField(field, action) {
  try {
    return action();
  } catch (error) {
    if (error instanceof BookingValidationError && !error.field)
      throw new BookingValidationError(field);
    throw error;
  }
}

module.exports = { rememberPassengerIndex, withPassengerField, withManifestPassenger, asField };

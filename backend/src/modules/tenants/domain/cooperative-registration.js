// TENANTS-02 (CRF-000012): una cooperativa siempre se registra con su administrador principal.
const CooperativeError = require('./cooperative-error');
const { createCooperativeData } = require('./cooperative');

const FIELDS = ['cooperative', 'admin'];

/** Exige exactamente `{ cooperative, admin }`; las credenciales las valida `auth`. */
function readCooperativeRegistration(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== FIELDS.length ||
    !FIELDS.every((key) => key in input)
  )
    throw new CooperativeError('VALIDATION_ERROR');
  return Object.freeze({ cooperative: cooperativeData(input.cooperative), admin: input.admin });
}

// VALID-01: el campo se informa con su ruta en el cuerpo (`cooperative.ruc`).
function cooperativeData(input) {
  try {
    return createCooperativeData(input);
  } catch (error) {
    if (error instanceof CooperativeError && error.field)
      throw new CooperativeError(error.code, `cooperative.${error.field}`);
    throw error;
  }
}

module.exports = { readCooperativeRegistration };

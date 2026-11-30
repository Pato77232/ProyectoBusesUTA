// VALID-01 (CRF-000011): teléfono ecuatoriano, celular 09XXXXXXXX o fijo 0[2-7]XXXXXXX.
const SEPARATORS = /[\s\-()]/g;
const MOBILE_PATTERN = /^09[0-9]{8}$/;
const LANDLINE_PATTERN = /^0[2-7][0-9]{7}$/;

/** Devuelve solo los dígitos del teléfono, o null si no es un celular o fijo válido. */
function normalizeEcuadorianPhone(value) {
  if (typeof value !== 'string') return null;
  const digits = value.replace(SEPARATORS, '');
  return MOBILE_PATTERN.test(digits) || LANDLINE_PATTERN.test(digits) ? digits : null;
}

module.exports = { normalizeEcuadorianPhone };

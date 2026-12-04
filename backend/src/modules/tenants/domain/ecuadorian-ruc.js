// VALID-01 (CRF-000011): RUC ecuatoriano con estructura y dígito verificador (spec §2).
const RUC_PATTERN = /^[0-9]{13}$/;
const MIN_PROVINCE = 1;
const MAX_PROVINCE = 24;
const FOREIGN_PROVINCE = 30;
const NO_ESTABLISHMENT = '000';
const MAX_NATURAL_PERSON_DIGIT = 5;
const PUBLIC_SECTOR_DIGIT = 6;
const PRIVATE_COMPANY_DIGIT = 9;
const MODULUS_10 = 10;
const MODULUS_11 = 11;
const PUBLIC_COEFFICIENTS = [3, 2, 7, 6, 5, 4, 3, 2];
const PRIVATE_COEFFICIENTS = [4, 3, 2, 7, 6, 5, 4, 3, 2];
const NATURAL_COEFFICIENTS = [2, 1, 2, 1, 2, 1, 2, 1, 2];

const digitsOf = (value) => [...value].map(Number);

function weightedSum(digits, coefficients) {
  return coefficients.reduce((sum, coefficient, index) => sum + digits[index] * coefficient, 0);
}

function naturalPersonCheck(digits) {
  const sum = NATURAL_COEFFICIENTS.reduce((total, coefficient, index) => {
    const product = digits[index] * coefficient;
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return (MODULUS_10 - (sum % MODULUS_10)) % MODULUS_10 === digits[9];
}

function modulus11Check(digits, coefficients) {
  const remainder = weightedSum(digits, coefficients) % MODULUS_11;
  const expected = remainder === 0 ? 0 : MODULUS_11 - remainder;
  return expected < MODULUS_10 && expected === digits[coefficients.length];
}

function validProvince(digits) {
  const province = digits[0] * 10 + digits[1];
  return (province >= MIN_PROVINCE && province <= MAX_PROVINCE) || province === FOREIGN_PROVINCE;
}

function validCheckDigit(digits) {
  const type = digits[2];
  if (type <= MAX_NATURAL_PERSON_DIGIT) return naturalPersonCheck(digits);
  if (type === PUBLIC_SECTOR_DIGIT) return modulus11Check(digits, PUBLIC_COEFFICIENTS);
  if (type === PRIVATE_COMPANY_DIGIT) return modulus11Check(digits, PRIVATE_COEFFICIENTS);
  return false;
}

/** Devuelve true si `value` es un RUC con estructura y dígito verificador válidos. */
function isValidEcuadorianRuc(value) {
  if (typeof value !== 'string' || !RUC_PATTERN.test(value)) return false;
  const digits = digitsOf(value);
  const establishment = value.slice(value.length - NO_ESTABLISHMENT.length);
  // El establecimiento de una entidad pública ocupa los 4 últimos dígitos; 000 nunca es válido.
  return validProvince(digits) && establishment !== NO_ESTABLISHMENT && validCheckDigit(digits);
}

module.exports = { isValidEcuadorianRuc };

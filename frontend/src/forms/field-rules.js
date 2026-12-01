// VALID-01 (CRF-000011): mismas reglas que el servidor (docs/specs/VALID-01.md §2).
// El servidor sigue siendo la autoridad; aquí solo se evita enviar datos que rechazará.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const MAX_EMAIL = 254;
const RUC_PATTERN = /^[0-9]{13}$/u;
const PHONE_SEPARATORS = /[\s\-()]/gu;
const MOBILE_PATTERN = /^09[0-9]{8}$/u;
const LANDLINE_PATTERN = /^0[2-7][0-9]{7}$/u;
const MAX_PROVINCE = 24;
const FOREIGN_PROVINCE = 30;
const MAX_NATURAL_PERSON_DIGIT = 5;
const PUBLIC_SECTOR_DIGIT = 6;
const PRIVATE_COMPANY_DIGIT = 9;
const PUBLIC_COEFFICIENTS = [3, 2, 7, 6, 5, 4, 3, 2];
const PRIVATE_COEFFICIENTS = [4, 3, 2, 7, 6, 5, 4, 3, 2];
const NATURAL_COEFFICIENTS = [2, 1, 2, 1, 2, 1, 2, 1, 2];

export function isValidEmail(value) {
  const email = typeof value === "string" ? value.trim() : "";
  return email.length <= MAX_EMAIL && EMAIL_PATTERN.test(email);
}

/** Devuelve solo los dígitos de un celular 09XXXXXXXX o fijo 0[2-7]XXXXXXX, o null. */
export function normalizeEcuadorianPhone(value) {
  if (typeof value !== "string") return null;
  const digits = value.replace(PHONE_SEPARATORS, "");
  return MOBILE_PATTERN.test(digits) || LANDLINE_PATTERN.test(digits)
    ? digits
    : null;
}

function naturalPersonCheck(digits) {
  const sum = NATURAL_COEFFICIENTS.reduce((total, coefficient, index) => {
    const product = digits[index] * coefficient;
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return (10 - (sum % 10)) % 10 === digits[9];
}

function modulus11Check(digits, coefficients) {
  const sum = coefficients.reduce(
    (total, coefficient, index) => total + digits[index] * coefficient,
    0,
  );
  const remainder = sum % 11;
  const expected = remainder === 0 ? 0 : 11 - remainder;
  return expected < 10 && expected === digits[coefficients.length];
}

/** RUC con provincia, establecimiento y dígito verificador válidos. */
export function isValidEcuadorianRuc(value) {
  if (typeof value !== "string" || !RUC_PATTERN.test(value)) return false;
  const digits = [...value].map(Number);
  const province = digits[0] * 10 + digits[1];
  if (
    (province < 1 || province > MAX_PROVINCE) &&
    province !== FOREIGN_PROVINCE
  )
    return false;
  if (value.endsWith("000")) return false;
  const type = digits[2];
  if (type <= MAX_NATURAL_PERSON_DIGIT) return naturalPersonCheck(digits);
  if (type === PUBLIC_SECTOR_DIGIT)
    return modulus11Check(digits, PUBLIC_COEFFICIENTS);
  if (type === PRIVATE_COMPANY_DIGIT)
    return modulus11Check(digits, PRIVATE_COEFFICIENTS);
  return false;
}

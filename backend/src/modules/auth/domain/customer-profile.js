// CRF-000023 (C-23): perfil del cliente. Datos fundamentales (cédula, nombre y nacimiento,
// mayor de edad) y facturación opcional, completa o vacía. Valida estructura; no acredita
// identidad ante el Registro Civil ni el SRI.
const AuthError = require('./auth-error');
const { isValidEcuadorianRuc } = require('../../tenants/domain/ecuadorian-ruc');
const { normalizeEcuadorianPhone } = require('../../tenants/domain/ecuadorian-phone');

const ESSENTIAL_FIELDS = Object.freeze(['fullName', 'identificationNumber', 'birthDate']);
const BILLING_FIELDS = Object.freeze(['identification', 'name', 'address', 'phone', 'email']);
const ADULT_AGE = 18;
const MAX_NAME = 120;
const MAX_BILLING_NAME = 150;
const MAX_ADDRESS = 200;
const MAX_EMAIL = 254;
const CEDULA_PATTERN = /^[0-9]{10}$/;
const CEDULA_COEFFICIENTS = Object.freeze([2, 1, 2, 1, 2, 1, 2, 1, 2]);
const DATE_PATTERN = /^(?!0000)\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

const MESSAGES = Object.freeze({
  fullName: 'Escribe tu nombre completo (máximo 120 caracteres).',
  identificationNumber: 'La cédula no es válida: revisa que los 10 dígitos estén bien escritos.',
  birthDate: 'Usa una fecha de nacimiento real: debes tener 18 años o más.',
  'billing.identification': 'Usa una cédula de 10 dígitos o un RUC de 13 dígitos válidos.',
  'billing.name': 'Escribe el nombre o la razón social (máximo 150 caracteres).',
  'billing.address': 'Escribe la dirección (máximo 200 caracteres).',
  'billing.phone': 'Usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.',
  'billing.email': 'Introduce un correo electrónico válido.',
  billing: 'Completa todos los datos de facturación o deja todos vacíos.',
});

const invalid = (field) => {
  throw new AuthError('VALIDATION_ERROR', field);
};

function isValidCedula(value) {
  if (!CEDULA_PATTERN.test(value) || value === '0000000000') return false;
  const sum = CEDULA_COEFFICIENTS.reduce((total, coefficient, index) => {
    const product = Number(value[index]) * coefficient;
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return (10 - (sum % 10)) % 10 === Number(value[9]);
}

function text(value, field, max) {
  if (typeof value !== 'string') invalid(field);
  const trimmed = value.trim();
  if (!trimmed || [...trimmed].length > max || CONTROL_CHARACTERS.test(trimmed)) invalid(field);
  return trimmed;
}

function calendarDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) invalid('birthDate');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    invalid('birthDate');
  return value;
}

/** Fecha en que una persona nacida en `birthDate` cumple la mayoría de edad. */
function adultFrom(birthDate) {
  const [year, month, day] = birthDate.split('-').map(Number);
  const date = new Date(Date.UTC(year + ADULT_AGE, month - 1, day));
  // Un 29 de febrero cumple el 1 de marzo en los años no bisiestos.
  return date.toISOString().slice(0, 10);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Datos fundamentales validados. `today` es la fecha local AAAA-MM-DD del servidor. */
function createEssentials(input, { today }) {
  if (!isPlainObject(input)) invalid();
  const fullName = text(input.fullName, 'fullName', MAX_NAME);
  if (!/\p{L}/u.test(fullName)) invalid('fullName');
  const identificationNumber =
    typeof input.identificationNumber === 'string' ? input.identificationNumber.trim() : '';
  if (!isValidCedula(identificationNumber)) invalid('identificationNumber');
  const birthDate = calendarDate(input.birthDate);
  if (adultFrom(birthDate) > today) invalid('birthDate');
  return Object.freeze({ fullName, identificationNumber, birthDate });
}

/** Facturación validada, o null si se deja vacía. Completa o vacía (spec §4). */
function createBilling(input) {
  if (input === null || input === undefined) return null;
  if (!isPlainObject(input) || Object.keys(input).some((key) => !BILLING_FIELDS.includes(key)))
    invalid();
  const filled = BILLING_FIELDS.filter(
    (field) => typeof input[field] === 'string' && input[field].trim(),
  );
  if (!filled.length) return null;
  if (filled.length !== BILLING_FIELDS.length) invalid('billing');
  const identification = input.identification.trim();
  if (!isValidCedula(identification) && !isValidEcuadorianRuc(identification))
    invalid('billing.identification');
  const phone = normalizeEcuadorianPhone(input.phone.trim()) ?? invalid('billing.phone');
  const email = input.email.trim().toLowerCase();
  if (email.length > MAX_EMAIL || !EMAIL_PATTERN.test(email)) invalid('billing.email');
  return Object.freeze({
    identification,
    name: text(input.name, 'billing.name', MAX_BILLING_NAME),
    address: text(input.address, 'billing.address', MAX_ADDRESS),
    phone,
    email,
  });
}

/** Perfil completo a guardar: datos fundamentales más facturación opcional. */
function createCustomerProfile(input, { today }) {
  if (
    !isPlainObject(input) ||
    Object.keys(input).some((key) => ![...ESSENTIAL_FIELDS, 'billing'].includes(key))
  )
    invalid();
  return Object.freeze({
    ...createEssentials(input, { today }),
    billing: createBilling(input.billing),
  });
}

module.exports = {
  ESSENTIAL_FIELDS,
  PROFILE_MESSAGES: MESSAGES,
  createEssentials,
  createBilling,
  createCustomerProfile,
  isValidCedula,
};

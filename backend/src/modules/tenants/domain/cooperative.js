const CooperativeError = require('./cooperative-error');
const { isValidEcuadorianRuc } = require('./ecuadorian-ruc');
const { normalizeEcuadorianPhone } = require('./ecuadorian-phone');

const FIELDS = ['name', 'ruc', 'email', 'phone', 'address'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;

// VALID-01: cada error indica el campo que falla; sin campo si el cuerpo está mal formado.
function invalid(field) {
  throw new CooperativeError('VALIDATION_ERROR', field);
}
function optionalText(value, field) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return invalid(field);
  return value.trim() || null;
}
function requiredName(value) {
  if (typeof value !== 'string' || !value.trim()) return invalid('name');
  return value.trim();
}
function ruc(value) {
  const trimmed = typeof value === 'string' ? value.trim() : null;
  return isValidEcuadorianRuc(trimmed) ? trimmed : invalid('ruc');
}
function email(value) {
  const text = optionalText(value, 'email')?.toLowerCase() || null;
  if (text && (text.length > MAX_EMAIL || !EMAIL_PATTERN.test(text))) return invalid('email');
  return text;
}
function phone(value) {
  const text = optionalText(value, 'phone');
  if (!text) return null;
  return normalizeEcuadorianPhone(text) ?? invalid('phone');
}
function createCooperativeData(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !FIELDS.includes(key))
  )
    return invalid();
  return Object.freeze({
    name: requiredName(input.name),
    ruc: ruc(input.ruc),
    email: email(input.email),
    phone: phone(input.phone),
    address: optionalText(input.address, 'address'),
  });
}

function createCooperativeUpdateData(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length === 0 ||
    Object.keys(input).some((key) => !FIELDS.includes(key))
  )
    return invalid();

  const data = {};
  if ('name' in input) data.name = requiredName(input.name);
  if ('ruc' in input) data.ruc = ruc(input.ruc);
  if ('email' in input) data.email = email(input.email);
  if ('phone' in input) data.phone = phone(input.phone);
  if ('address' in input) data.address = optionalText(input.address, 'address');
  return Object.freeze(data);
}

module.exports = { createCooperativeData, createCooperativeUpdateData };

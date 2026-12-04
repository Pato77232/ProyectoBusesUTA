const CooperativeError = require('./cooperative-error');
const { normalizeEcuadorianPhone } = require('./ecuadorian-phone');

// CRF-000060: datos que el administrador de la cooperativa puede mantener.
const PROFILE_FIELDS = [
  'name',
  'phone',
  'address',
  'description',
  'primaryColor',
  'secondaryColor',
];
const NAME_LENGTH = { min: 2, max: 120 };
const MAX_ADDRESS = 200;
const MAX_DESCRIPTION = 500;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

function invalid(field) {
  throw new CooperativeError('VALIDATION_ERROR', field && `profile.${field}`);
}
function optionalText(value, field, max) {
  if (value === null) return null;
  if (typeof value !== 'string') return invalid(field);
  const text = value.trim();
  if (text.length > max) return invalid(field);
  return text || null;
}
const rules = {
  name(value) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (text.length < NAME_LENGTH.min || text.length > NAME_LENGTH.max) return invalid('name');
    return text;
  },
  phone(value) {
    const text = optionalText(value, 'phone', Number.MAX_SAFE_INTEGER);
    if (!text) return null;
    return normalizeEcuadorianPhone(text) ?? invalid('phone');
  },
  address: (value) => optionalText(value, 'address', MAX_ADDRESS),
  description: (value) => optionalText(value, 'description', MAX_DESCRIPTION),
  primaryColor: (value) => color(value, 'primaryColor'),
  secondaryColor: (value) => color(value, 'secondaryColor'),
};
function color(value, field) {
  const text = optionalText(value, field, 7);
  if (!text) return null;
  return COLOR_PATTERN.test(text) ? text.toLowerCase() : invalid(field);
}

/** Valida una edición parcial: solo campos conocidos y al menos uno. */
function createProfileChanges(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid();
  const keys = Object.keys(input);
  if (!keys.length || keys.some((key) => !PROFILE_FIELDS.includes(key))) return invalid();
  const changes = {};
  for (const key of keys) changes[key] = rules[key](input[key]);
  return Object.freeze(changes);
}

module.exports = { createProfileChanges, PROFILE_FIELDS };

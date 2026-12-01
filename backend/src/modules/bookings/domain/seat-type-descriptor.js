const DEFAULTS = Object.freeze({
  NORMAL: Object.freeze({ id: null, name: 'Normal', color: '#2563EB', pricingCategory: 'NORMAL' }),
  VIP: Object.freeze({ id: null, name: 'VIP', color: '#7C3AED', pricingCategory: 'VIP' }),
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function descriptor(value, category, { legacy = false } = {}) {
  if (category === 'ACCESSIBLE' && (value === null || value === undefined)) return null;
  if (value === undefined && legacy && DEFAULTS[category]) return DEFAULTS[category];
  if (
    !value ||
    !(UUID.test(value.id || '') || (legacy && value.id === null)) ||
    typeof value.name !== 'string' ||
    value.name !== value.name.trim() ||
    Array.from(value.name).length < 1 ||
    Array.from(value.name).length > 50 ||
    !/^#[0-9A-F]{6}$/.test(value.color || '') ||
    !['NORMAL', 'VIP'].includes(value.pricingCategory) ||
    value.pricingCategory !== category
  ) {
    throw new TypeError('Descriptor de tipo de asiento incoherente.');
  }
  return Object.freeze({
    id: value.id,
    name: value.name,
    color: value.color,
    pricingCategory: value.pricingCategory,
  });
}
module.exports = { descriptor };

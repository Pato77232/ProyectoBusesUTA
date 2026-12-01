class SeatTypeError extends Error {
  constructor(code = 'VALIDATION_ERROR') {
    const messages = {
      VALIDATION_ERROR: 'Datos de tipo de asiento inválidos.',
      FORBIDDEN: 'Necesitas una sesión de administrador de cooperativa.',
      SEAT_TYPE_NOT_FOUND: 'El tipo de asiento no está disponible.',
      SEAT_TYPE_NAME_CONFLICT: 'Ya existe un tipo con ese nombre en tu cooperativa.',
      DEFAULT_SEAT_TYPE_REQUIRED: 'El tipo predeterminado Normal debe permanecer activo.',
      SEAT_TYPE_INACTIVE: 'Un tipo elegido está inactivo. Actualiza la selección.',
    };
    super(messages[code]);
    this.code = code;
    this.httpStatus =
      {
        FORBIDDEN: 403,
        SEAT_TYPE_NOT_FOUND: 404,
        SEAT_TYPE_NAME_CONFLICT: 409,
        DEFAULT_SEAT_TYPE_REQUIRED: 409,
        SEAT_TYPE_INACTIVE: 409,
      }[code] || 400;
  }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function assert(value) {
  if (!value) throw new SeatTypeError();
}
function fields(input, allowed) {
  assert(input && typeof input === 'object' && !Array.isArray(input));
  assert(Object.keys(input).length > 0 && Object.keys(input).every((key) => allowed.includes(key)));
}
function name(value) {
  assert(typeof value === 'string');
  const result = value.trim().normalize('NFC');
  assert(Array.from(result).length >= 1 && Array.from(result).length <= 50);
  return result;
}
function color(value) {
  assert(typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value));
  return value.toUpperCase();
}
function seatTypeData(input, partial = false) {
  fields(input, partial ? ['name', 'color'] : ['name', 'color', 'pricingCategory']);
  const result = {};
  if (!partial || Object.hasOwn(input, 'name')) {
    result.name = name(input.name);
    result.nameKey = result.name.toLowerCase();
  }
  if (!partial || Object.hasOwn(input, 'color')) result.color = color(input.color);
  if (!partial) {
    assert(['NORMAL', 'VIP'].includes(input.pricingCategory));
    result.pricingCategory = input.pricingCategory;
  }
  return result;
}
function seatTypeId(value) {
  assert(typeof value === 'string' && UUID.test(value));
  return value.toLowerCase();
}
function seatTypeStatus(input) {
  fields(input, ['status']);
  assert(['ACTIVE', 'INACTIVE'].includes(input.status));
  return input.status;
}
function assertActor(actor) {
  if (actor?.role !== 'COOPERATIVE_ADMIN' || !UUID.test(actor.cooperative_id || ''))
    throw new SeatTypeError('FORBIDDEN');
  return actor.cooperative_id;
}
function assignments(value) {
  assert(Array.isArray(value));
  const seen = new Set();
  return value.map((entry) => {
    fields(entry, ['layoutSeatKey', 'seatTypeId']);
    assert(
      typeof entry.layoutSeatKey === 'string' &&
        entry.layoutSeatKey.trim() === entry.layoutSeatKey &&
        entry.layoutSeatKey.length > 0 &&
        !seen.has(entry.layoutSeatKey),
    );
    seen.add(entry.layoutSeatKey);
    return Object.freeze({
      layoutSeatKey: entry.layoutSeatKey,
      seatTypeId: seatTypeId(entry.seatTypeId),
    });
  });
}
module.exports = {
  SeatTypeError,
  seatTypeData,
  seatTypeId,
  seatTypeStatus,
  assertActor,
  assignments,
};

const {
  BusRegistrationValidationError,
  BusGroupNotFoundError,
} = require('./bus-registration-error');

const FIELDS = [
  'chassisOptionId',
  'chassisOption',
  'plate',
  'vin',
  'unitNumber',
  'bodyworkBrand',
  'color',
  'busGroupId',
  'seatLayoutId',
  'seatLayoutVersion',
  'disabledSeatKeys',
  'vipSeatKeys',
  'seatTypeAssignments',
  'accessibleSeatKeys',
];
const PLATE_PATTERN = /^[A-Z]{3}-?[0-9]{4}$/;
const DECIMAL_PATTERN = /^[0-9]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PLATE_LETTER_COUNT = 3;

// VALID-01: `field` indica el campo del formulario que falla, si corresponde a uno.
function requireValid(condition, field) {
  if (!condition) throw new BusRegistrationValidationError(field);
}

function requiredText(value, field) {
  requireValid(typeof value === 'string' && value.trim().length > 0, field);
  return value.trim();
}

function canonicalPlate(value) {
  const plate = requiredText(value, 'plate').toUpperCase();
  requireValid(PLATE_PATTERN.test(plate), 'plate');
  return plate.replace('-', '');
}

function unitNumber(value) {
  let normalized = value;
  if (typeof value === 'string') {
    requireValid(DECIMAL_PATTERN.test(value.trim()), 'unitNumber');
    normalized = Number(value.trim());
  }
  requireValid(Number.isSafeInteger(normalized) && normalized > 0, 'unitNumber');
  return normalized;
}

function seatKeys(value = []) {
  requireValid(Array.isArray(value));
  const keys = [];
  for (const key of value) {
    requireValid(typeof key === 'string' && key.length > 0 && key === key.trim());
    keys.push(key);
  }
  requireValid(new Set(keys).size === keys.length);
  return Object.freeze(keys);
}

function createBusRegistrationData(input) {
  requireValid(input && typeof input === 'object' && !Array.isArray(input));
  requireValid([Object.prototype, null].includes(Object.getPrototypeOf(input)));
  requireValid(Object.keys(input).every((key) => FIELDS.includes(key)));
  const busGroupId = requiredText(input.busGroupId, 'busGroupId').toLowerCase();
  requireValid(UUID_PATTERN.test(busGroupId), 'busGroupId');
  requireValid(
    Number.isSafeInteger(input.seatLayoutVersion) && input.seatLayoutVersion > 0,
    'seatLayoutId',
  );
  requireValid(!(input.seatTypeAssignments !== undefined && input.vipSeatKeys !== undefined));
  return Object.freeze({
    ...(input.seatTypeAssignments !== undefined && {
      seatTypeAssignments: require('./seat-type').assignments(input.seatTypeAssignments),
    }),
    ...(input.chassisOptionId !== undefined && {
      chassisOptionId: require('./bus-catalog').id(input.chassisOptionId),
    }),
    ...(input.chassisOption !== undefined && { chassisOption: requiredText(input.chassisOption) }),
    plate: canonicalPlate(input.plate),
    vin: requiredText(input.vin, 'vin').toUpperCase(),
    unitNumber: unitNumber(input.unitNumber),
    bodyworkBrand: requiredText(input.bodyworkBrand, 'bodyworkBrand'),
    color: requiredText(input.color, 'color'),
    busGroupId,
    seatLayoutId: requiredText(input.seatLayoutId, 'seatLayoutId'),
    seatLayoutVersion: input.seatLayoutVersion,
    disabledSeatKeys: seatKeys(input.disabledSeatKeys),
    // Campo opcional: un alta sin marcas conserva exactamente su forma anterior.
    ...(input.vipSeatKeys !== undefined && { vipSeatKeys: seatKeys(input.vipSeatKeys) }),
    ...(input.accessibleSeatKeys !== undefined && {
      accessibleSeatKeys: seatKeys(input.accessibleSeatKeys),
    }),
  });
}

function formatBusPlate(value) {
  const plate = canonicalPlate(value);
  return `${plate.slice(0, PLATE_LETTER_COUNT)}-${plate.slice(PLATE_LETTER_COUNT)}`;
}

/** El grupo procede del puerto del servidor; la cooperativa, del actor verificado. */
function assertBusGroupOwnership(group, cooperativeId, busGroupId) {
  if (
    typeof cooperativeId !== 'string' ||
    !UUID_PATTERN.test(cooperativeId) ||
    typeof busGroupId !== 'string' ||
    !UUID_PATTERN.test(busGroupId) ||
    !group ||
    group.id !== busGroupId ||
    group.cooperative_id !== cooperativeId
  ) {
    throw new BusGroupNotFoundError();
  }
}

module.exports = { createBusRegistrationData, formatBusPlate, assertBusGroupOwnership };

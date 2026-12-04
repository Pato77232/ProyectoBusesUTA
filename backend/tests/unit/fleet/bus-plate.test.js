const {
  assertBusPlateFormat,
  BusPlateValidationError,
} = require('../../../src/modules/fleet/domain/bus-plate');
const {
  createBusRegistrationData,
  formatBusPlate,
} = require('../../../src/modules/fleet/domain/bus-registration');
const {
  BusRegistrationValidationError,
} = require('../../../src/modules/fleet/domain/bus-registration-error');

test.each(['ABC-1234', 'abc-1234', ' ABC-0123 ', 'ABC-0000'])(
  'alta acepta %s sin inventar dígitos',
  (plate) => {
    expect(() => assertBusPlateFormat(plate)).not.toThrow();
  },
);
test.each([
  'ABC1234',
  'ABC-123',
  'AB-123',
  'ABCD-1234',
  'ABC--1234',
  'ABC–1234',
  'ABC 1234',
  'ABC-12345',
  'ÁBC-1234',
  'ßA-1234',
  'ıBC-1234',
  'ſBC-1234',
  '',
  null,
  1234,
])('alta rechaza %j con error de placa explícito', (plate) => {
  expect(() => assertBusPlateFormat(plate)).toThrow(BusPlateValidationError);
  expect(() => assertBusPlateFormat(plate)).toThrow(
    expect.objectContaining({
      code: 'BUS_PLATE_INVALID',
      message: 'Usa tres letras, guion y cuatro dígitos, por ejemplo ABC-1234.',
    }),
  );
});
test('el error específico conserva la traducción HTTP de validación existente', () => {
  expect(new BusPlateValidationError()).toBeInstanceOf(BusRegistrationValidationError);
});
test('DTO interno sigue siendo canónico e idempotente y se presenta con guion', () => {
  const data = {
    plate: 'ABC-0123',
    vin: 'QA',
    unitNumber: 1,
    bodyworkBrand: 'Marca',
    color: 'Blanco',
    busGroupId: '11111111-1111-4111-8111-111111111111',
    seatLayoutId: 'SINGLE_DECK_2_2',
    seatLayoutVersion: 1,
  };
  const normalized = createBusRegistrationData(data);
  expect(normalized.plate).toBe('ABC0123');
  expect(createBusRegistrationData(normalized)).toEqual(normalized);
  expect(formatBusPlate(normalized.plate)).toBe('ABC-0123');
});

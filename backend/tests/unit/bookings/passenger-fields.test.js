// VALID-01 (CRF-000011): cada error de pasajero indica `passengers.N.campo`.
const {
  createPassengerManifest,
} = require('../../../src/modules/bookings/domain/passenger-manifest');
const {
  validatePassengerContact,
} = require('../../../src/modules/bookings/domain/passenger-contact');
const { bookingErrorBody } = require('../../../src/modules/bookings/interfaces/booking-error-body');

const context = Object.freeze({ onDate: '2026-10-25' });
const departureDate = '2026-11-20';
// Datos sintéticos: no representan identidades verificadas.
const adult = Object.freeze({
  seatId: '01',
  identificationNumber: '0100000009',
  fullName: 'Ana Ejemplo',
  birthDate: '2000-01-01',
  contact: Object.freeze({ email: 'ana@example.ec' }),
});
const minor = Object.freeze({
  seatId: '02',
  identificationNumber: '0900000001',
  fullName: 'José Ejemplo',
  birthDate: '2015-02-28',
  contact: Object.freeze({
    email: 'tutor@example.ec',
    guardian: Object.freeze({ fullName: 'María Tutora', birthDate: '1985-05-05' }),
  }),
});

function fieldOf(action) {
  try {
    action();
  } catch (error) {
    return { code: error.code, field: error.field };
  }
  throw new Error('Se esperaba un error de validación');
}

function manifest(second) {
  return createPassengerManifest({ seatIds: ['01', '02'], passengers: [adult, second] }, context);
}

function contactRules(second) {
  const passengers = manifest(second);
  return () => passengers.forEach((p) => validatePassengerContact(p, departureDate));
}

test.each([
  ['fecha inexistente', { birthDate: '2015-02-30' }, 'birthDate'],
  ['fecha posterior a hoy', { birthDate: '2026-10-26' }, 'birthDate'],
  ['nombre vacío', { fullName: '  ' }, 'fullName'],
  ['cédula inválida', { identificationNumber: '0900000002' }, 'identificationNumber'],
  ['correo inválido', { contact: { email: 'tutor@' } }, 'contact.email'],
  [
    'nacimiento inexistente del responsable',
    { contact: { ...minor.contact, guardian: { fullName: 'María', birthDate: '1985-13-01' } } },
    'contact.guardian.birthDate',
  ],
])('%s del segundo pasajero informa su campo', (_reason, change, field) => {
  expect(fieldOf(() => manifest({ ...minor, ...change }))).toEqual({
    code: 'BOOKING_VALIDATION_ERROR',
    field: `passengers.1.${field}`,
  });
});

test.each([
  [
    'menor sin responsable',
    { contact: { email: 'tutor@example.ec' } },
    'contact.guardian.fullName',
  ],
  [
    'responsable menor de edad',
    { contact: { ...minor.contact, guardian: { fullName: 'Primo', birthDate: '2010-01-01' } } },
    'contact.guardian.birthDate',
  ],
  ['adulto con responsable', { birthDate: '1990-01-01' }, 'contact.guardian'],
])('orden del flujo: %s', (_reason, change, field) => {
  expect(fieldOf(contactRules({ ...minor, ...change }))).toEqual({
    code: 'BOOKING_VALIDATION_ERROR',
    field: `passengers.1.${field}`,
  });
});

test('el índice corresponde al arreglo enviado aunque los asientos vayan en otro orden', () => {
  const passengers = createPassengerManifest(
    {
      seatIds: ['01', '02'],
      passengers: [{ ...minor, contact: { email: 'x@example.ec' } }, adult],
    },
    context,
  );
  expect(
    fieldOf(() => passengers.forEach((p) => validatePassengerContact(p, departureDate))),
  ).toEqual({ code: 'BOOKING_VALIDATION_ERROR', field: 'passengers.0.contact.guardian.fullName' });
});

test('los pasajeros válidos no generan errores', () => {
  expect(() => contactRules(minor)()).not.toThrow();
});

test('el cuerpo HTTP lleva el campo y su mensaje; sin campo conserva el mensaje general', () => {
  expect(
    bookingErrorBody({
      code: 'BOOKING_VALIDATION_ERROR',
      message: 'Los datos de la reserva no son válidos.',
      field: 'passengers.0.birthDate',
    }),
  ).toEqual({
    code: 'BOOKING_VALIDATION_ERROR',
    message: 'La fecha de nacimiento no existe o es posterior a la fecha del viaje.',
    field: 'passengers.0.birthDate',
  });
  expect(
    bookingErrorBody({
      code: 'BOOKING_VALIDATION_ERROR',
      message: 'Los datos de la reserva no son válidos.',
    }),
  ).toEqual({
    code: 'BOOKING_VALIDATION_ERROR',
    message: 'Los datos de la reserva no son válidos.',
  });
});

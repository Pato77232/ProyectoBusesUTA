const assertOneFrequencyPerBusDay = require('../../../../src/modules/route-sheets/domain/services/assert-one-frequency-per-bus-day');
const validateRoutePattern = require('../../../../src/modules/route-sheets/domain/services/validate-route-pattern');

// CRF-000043 (C-05): una frecuencia por bus y día; el día es la fecha local de salida.
const service = (departureAt, frequencyId = 'f1') => ({
  kind: 'SERVICE',
  frequencyId,
  departureAt,
});
const agenda = (busId, activities) => ({ busId, activities, blocks: [] });

function conflictOf(agendas) {
  try {
    assertOneFrequencyPerBusDay(agendas);
  } catch (error) {
    return error;
  }
  return null;
}

test('criterio 1: rechaza dos frecuencias del mismo bus el mismo día y explica el motivo', () => {
  const error = conflictOf([
    agenda('b1', [
      service('2030-01-01T07:00:00-05:00'),
      service('2030-01-01T13:00:00-05:00', 'f2'),
    ]),
  ]);
  expect(error).toMatchObject({ code: 'ROUTE_BUS_DAY_CONFLICT', httpStatus: 409 });
  expect(error.message).toBe(
    'Un bus solo puede cubrir una frecuencia por día: el 2030-01-01 tendría salidas a las 07:00 y a las 13:00. Intercambia la unidad con otra celda de ese día.',
  );
});

test('permite una frecuencia por día al mismo bus y la misma fecha a buses distintos', () => {
  expect(
    conflictOf([
      agenda('b1', [service('2030-01-01T07:00:00-05:00'), service('2030-01-02T07:00:00-05:00')]),
      agenda('b2', [service('2030-01-01T07:00:00-05:00', 'f2')]),
    ]),
  ).toBeNull();
});

test('criterio 2: una salida nocturna pertenece a su fecha de salida, no a la de llegada', () => {
  // 23:30 del 1 de enero en Ecuador es 04:30 UTC del día 2.
  const night = service('2030-01-02T04:30:00Z');
  expect(conflictOf([agenda('b1', [night, service('2030-01-02T07:00:00-05:00')])])).toBeNull();
  expect(conflictOf([agenda('b1', [service('2030-01-01T06:00:00-05:00'), night])])).toMatchObject({
    code: 'ROUTE_BUS_DAY_CONFLICT',
    message: expect.stringContaining('el 2030-01-01 tendría salidas a las 06:00 y a las 23:30'),
  });
});

test('los descansos y traslados no cuentan como frecuencia', () => {
  expect(
    conflictOf([
      agenda('b1', [
        service('2030-01-01T07:00:00-05:00'),
        { kind: 'TRANSFER', departureAt: '2030-01-01T12:00:00-05:00' },
      ]),
    ]),
  ).toBeNull();
});

test('deja que el validador de forma explique entradas mal formadas', () => {
  for (const agendas of [undefined, null, 'x', [null], [{ busId: 'b1' }]]) {
    expect(conflictOf(agendas)).toBeNull();
  }
});

test('el calendario diario aplica la regla antes de su validación estructural', () => {
  expect(() =>
    validateRoutePattern({
      rotationCalendar: { rows: [] },
      cycleStartDate: '2030-01-01',
      cycleLengthDays: 4,
      agendas: [
        agenda('b1', [
          service('2030-01-01T07:00:00-05:00'),
          service('2030-01-01T13:00:00-05:00', 'f2'),
        ]),
      ],
    }),
  ).toThrow(expect.objectContaining({ code: 'ROUTE_BUS_DAY_CONFLICT' }));
});

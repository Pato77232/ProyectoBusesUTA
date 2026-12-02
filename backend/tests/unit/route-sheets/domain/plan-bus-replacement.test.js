// CRF-000049: reglas puras del reemplazo de un bus averiado (D1–D3).
const {
  planBusReplacement,
} = require('../../../../src/modules/route-sheets/domain/services/plan-bus-replacement');
const {
  createBusReplacementRequest,
} = require('../../../../src/modules/route-sheets/domain/value-objects/bus-replacement-request');

const FROM = 'aaaaaaaa-0000-4000-8000-000000000001';
const TO = 'aaaaaaaa-0000-4000-8000-000000000002';
const OTHER = 'aaaaaaaa-0000-4000-8000-000000000003';
const NOW = Date.parse('2030-01-01T06:00:00-05:00');
const id = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const seat = (busPrefix, label, category = 'NORMAL') => ({
  seatId: id(busPrefix, label),
  layoutSeatKey: `seat-${label}`,
  label,
  deck: 1,
  row: label,
  column: 0,
  category,
  offered: true,
});
const inventory = (busId, prefix, labels, vip = []) => ({
  schemaVersion: 1,
  busId,
  seats: labels.map((label) => seat(prefix, label, vip.includes(label) ? 'VIP' : 'NORMAL')),
});
const trip = (n, departureAt, arrivalAt, busId = FROM) => ({
  id: id('cccccccc', n),
  busId,
  departureAt,
  arrivalAt,
  preparationMinutes: 30,
  snapshot: inventory(busId, 'bbbbbbbb', [1, 2, 3, 4], [1]),
});
const request = (effectiveFrom = '2030-01-01T06:00:00-05:00') =>
  createBusReplacementRequest(
    { fromBusId: FROM, toBusId: TO, effectiveFrom, reason: 'Falla de motor' },
    NOW,
  );
const trips = () => [
  trip(1, '2030-01-01T05:00:00.000Z', '2030-01-01T06:00:00.000Z'),
  trip(2, '2030-01-01T12:00:00.000Z', '2030-01-01T13:00:00.000Z'),
  trip(3, '2030-01-01T18:00:00.000Z', '2030-01-01T19:00:00.000Z'),
  trip(4, '2030-01-01T15:00:00.000Z', '2030-01-01T16:00:00.000Z', OTHER),
];
const plan = (overrides = {}) =>
  planBusReplacement({
    request: request(),
    trips: trips(),
    occupiedByTrip: new Map(),
    targetInventory: inventory(TO, 'dddddddd', [1, 2, 3, 4, 5], [1]),
    commitments: [],
    ...overrides,
  });

test('D2: reemplaza solo las salidas del bus averiado posteriores al instante', () => {
  const planned = plan();
  expect(planned.map((t) => t.tripId)).toEqual([id('cccccccc', 2), id('cccccccc', 3)]);
  expect(planned.every((t) => t.fromBusId === FROM && t.snapshot.busId === TO)).toBe(true);
});

test('D1: los asientos que coinciden en número y categoría conservan su identificador', () => {
  const occupiedByTrip = new Map([[id('cccccccc', 2), [id('bbbbbbbb', 1), id('bbbbbbbb', 3)]]]);
  const [first] = plan({ occupiedByTrip });
  const byLabel = new Map(first.snapshot.seats.map((s) => [s.label, s]));
  expect(byLabel.get(1).seatId).toBe(id('bbbbbbbb', 1));
  expect(byLabel.get(3).seatId).toBe(id('bbbbbbbb', 3));
  expect(byLabel.get(5).seatId).toBe(id('dddddddd', 5));
  expect(first.snapshot.seats).toHaveLength(5);
});

test('D1: rechaza el bus que no tiene un asiento ocupado o lo tiene con otra categoría', () => {
  const occupiedByTrip = new Map([
    [id('cccccccc', 2), [id('bbbbbbbb', 1), id('bbbbbbbb', 4)]],
    [id('cccccccc', 3), [id('bbbbbbbb', 4)]],
  ]);
  const targetInventory = inventory(TO, 'dddddddd', [1, 2, 3], []);
  expect(() => plan({ occupiedByTrip, targetInventory })).toThrow(
    expect.objectContaining({
      code: 'BUS_REPLACEMENT_SEATS_INCOMPATIBLE',
      httpStatus: 409,
      message: expect.stringContaining('asientos ocupados 1, 4'),
    }),
  );
});

test('D1: un asiento libre que no existe en el bus nuevo no impide el reemplazo', () => {
  const targetInventory = inventory(TO, 'dddddddd', [1, 2], [1]);
  const planned = plan({ targetInventory });
  expect(planned[0].snapshot.seats.map((s) => s.label)).toEqual([1, 2]);
});

test('D3: rechaza el bus nuevo con otra salida que se cruza, incluida la preparación', () => {
  const commitments = [
    {
      departureAt: '2030-01-01T19:20:00.000Z',
      arrivalAt: '2030-01-01T20:00:00.000Z',
      preparationMinutes: 0,
    },
  ];
  expect(() => plan({ commitments })).toThrow(
    expect.objectContaining({ code: 'BUS_REPLACEMENT_BUS_BUSY', httpStatus: 409 }),
  );
  const free = [{ ...commitments[0], departureAt: '2030-01-01T19:30:00.000Z' }];
  expect(plan({ commitments: free })).toHaveLength(2);
});

test('D2: sin salidas del bus averiado después del instante no hay reemplazo', () => {
  expect(() => plan({ request: request('2030-01-02T00:00:00-05:00') })).toThrow(
    expect.objectContaining({ code: 'BUS_REPLACEMENT_NO_TRIPS', httpStatus: 409 }),
  );
});

describe('solicitud de reemplazo', () => {
  const body = (overrides = {}) => ({
    fromBusId: FROM,
    toBusId: TO,
    effectiveFrom: '2030-01-01T08:00:00-05:00',
    reason: '  Falla de motor  ',
    ...overrides,
  });

  test('normaliza motivo e instante', () => {
    const value = createBusReplacementRequest(body(), NOW);
    expect(value.reason).toBe('Falla de motor');
    expect(value.effectiveFromMs).toBe(Date.parse('2030-01-01T13:00:00Z'));
    expect(
      createBusReplacementRequest(body({ effectiveFrom: '2030-01-01T05:58:00-05:00' }), NOW),
    ).toMatchObject({ effectiveFromMs: NOW });
  });

  test.each([
    ['sin motivo', { reason: '   ' }],
    ['motivo largo', { reason: 'x'.repeat(501) }],
    ['mismo bus', { toBusId: FROM }],
    ['bus inválido', { fromBusId: 'bus-1' }],
    ['instante sin zona', { effectiveFrom: '2030-01-01T08:00:00' }],
    ['instante pasado', { effectiveFrom: '2030-01-01T05:00:00-05:00' }],
    ['campo extra', { cooperativeId: OTHER }],
  ])('rechaza %s', (_name, overrides) => {
    expect(() => createBusReplacementRequest(body(overrides), NOW)).toThrow(
      expect.objectContaining({ code: 'BUS_REPLACEMENT_INVALID', httpStatus: 400 }),
    );
  });
});

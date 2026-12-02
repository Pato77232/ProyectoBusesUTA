const schedule = require('../../../src/modules/frequencies/domain/frequency-schedule');
test('horarios reales de paradas y destino atraviesan medianoche', () => {
  expect(
    schedule('23:00', '03:00', [{ arrival_time: '00:00', departure_time: '00:10' }], 1).points,
  ).toEqual([
    { position: 0, departureMinutes: 1380 },
    { position: 1, arrivalMinutes: 1440, departureMinutes: 1450 },
    { position: 2, arrivalMinutes: 1620 },
  ]);
});
test.each([
  ['07:00', '07:00', [], 0],
  ['07:00', '99:00', [], 0],
  ['07:00', '10:00', [], 1],
])('rechaza horarios inválidos %s %s', (...input) => {
  expect(() => schedule(...input)).toThrow();
});

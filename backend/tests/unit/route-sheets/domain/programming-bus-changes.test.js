const programmingBusChanges = require('../../../../src/modules/route-sheets/domain/services/programming-bus-changes');

const service = {
  kind: 'SERVICE',
  requiredServiceId: 'salida',
  departureAt: '2030-01-02T03:30:00.000Z',
};
const rest = { kind: 'REST', id: 'descanso', startAt: '2030-01-01T05:00:00.000Z' };
const previous = {
  agendas: [
    { busId: 'bus-1', activities: [service], blocks: [] },
    { busId: 'bus-2', activities: [], blocks: [rest] },
  ],
};

test('agrupa las dos celdas del intercambio con su fecha local y las unidades', () => {
  const next = {
    agendas: [
      { busId: 'bus-2', activities: [service], blocks: [] },
      { busId: 'bus-1', activities: [], blocks: [rest] },
    ],
  };
  expect(programmingBusChanges(previous, next)).toEqual([
    {
      kind: 'SERVICE',
      cellId: 'salida',
      serviceDate: '2030-01-01',
      previousBusId: 'bus-1',
      newBusId: 'bus-2',
    },
    {
      kind: 'REST',
      cellId: 'descanso',
      serviceDate: '2030-01-01',
      previousBusId: 'bus-2',
      newBusId: 'bus-1',
    },
  ]);
});

test('omite la primera programación y las unidades que se conservan', () => {
  expect(programmingBusChanges(null, previous)).toEqual([]);
  expect(programmingBusChanges(previous, previous)).toEqual([]);
});

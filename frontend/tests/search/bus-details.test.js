import test from 'node:test';
import assert from 'node:assert/strict';
import { busDetailRows, busDetailsPath } from '../../src/search/bus-details.js';

const trip = { tripId: '6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b', fromPosition: 1, toPosition: 2 };
const bus = {
  unitNumber: 12,
  bodyworkBrand: 'Marcopolo',
  chassisOption: 'Mercedes-Benz O500',
  color: 'Azul',
  capacity: 42,
  seatLayout: { name: 'Un piso 2+2', arrangement: '2+2', decks: 1 },
};

test('consulta el detalle del bus del viaje y tramo del resultado', () => {
  assert.equal(
    busDetailsPath(trip),
    '/api/v1/trips/6f1d2c3b-4a5e-4f60-8a7b-9c0d1e2f3a4b/bus?fromPosition=1&toPosition=2',
  );
});

test('muestra el número de unidad y los demás datos del bus', () => {
  assert.deepEqual(busDetailRows({ bus }), [
    ['Número de unidad', '12'],
    ['Carrocería', 'Marcopolo'],
    ['Chasis', 'Mercedes-Benz O500'],
    ['Color', 'Azul'],
    ['Capacidad', '42 asientos'],
    ['Distribución', 'Un piso 2+2'],
  ]);
});

test('omite los datos opcionales vacíos y describe la distribución sin nombre', () => {
  const rows = busDetailRows({
    bus: { ...bus, chassisOption: null, seatLayout: { name: null, arrangement: '2+1', decks: 2 } },
  });
  assert.deepEqual(rows.map(([label]) => label), [
    'Número de unidad',
    'Carrocería',
    'Color',
    'Capacidad',
    'Distribución',
  ]);
  assert.equal(rows.at(-1)[1], '2 pisos 2+1');
});

test('rechaza respuestas incompletas o inválidas', () => {
  for (const response of [
    null,
    {},
    { bus: { ...bus, unitNumber: 0 } },
    { bus: { ...bus, capacity: '42' } },
    { bus: { ...bus, bodyworkBrand: ' ' } },
    { bus: { ...bus, color: null } },
  ])
    assert.throws(() => busDetailRows(response), /inválido/);
});

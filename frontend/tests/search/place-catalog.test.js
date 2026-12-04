import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterPlaces,
  normalize,
  placesFromCatalog,
  resolvePlace,
  validateRoute,
} from '../../src/search/place-catalog.js';

const catalog = {
  provinces: [
    { code: '05', name: 'Cotopaxi' },
    { code: '17', name: 'Pichincha' },
    { code: '18', name: 'Tungurahua' },
    { code: '11', name: 'Loja' },
    { code: '13', name: 'Manabí' },
  ],
  cantons: [
    { code: '1801', name: 'Ambato', province_code: '18', route_name: 'Ambato' },
    { code: '1701', name: 'Quito', province_code: '17', route_name: 'Quito' },
    { code: '0505', name: 'Salcedo', province_code: '05', route_name: 'Salcedo' },
    { code: '0501', name: 'Latacunga', province_code: '05', route_name: 'Latacunga' },
    { code: '1110', name: 'Olmedo', province_code: '11', route_name: 'Olmedo (Loja)' },
    { code: '1311', name: 'Olmedo', province_code: '13', route_name: 'Olmedo (Manabí)' },
  ],
};
const places = placesFromCatalog(catalog);

test('normaliza tildes, mayúsculas y espacios', () => {
  assert.equal(normalize('  MANABÍ   Norte '), 'manabi norte');
});

test('convierte el catálogo en lugares ordenados con su provincia y nombre de ruta', () => {
  assert.deepEqual(
    places.map(({ value, province }) => [value, province]),
    [
      ['Ambato', 'Tungurahua'],
      ['Latacunga', 'Cotopaxi'],
      ['Olmedo (Loja)', 'Loja'],
      ['Olmedo (Manabí)', 'Manabí'],
      ['Quito', 'Pichincha'],
      ['Salcedo', 'Cotopaxi'],
    ],
  );
  assert.throws(() => placesFromCatalog({ cantons: [] }));
});

test('filtra por cantón o provincia y prioriza los que empiezan con el texto', () => {
  assert.deepEqual(
    filterPlaces(places, 'la').map(({ value }) => value),
    ['Latacunga'],
  );
  // «a» empieza Ambato y aparece dentro del resto: Ambato va primero.
  assert.equal(filterPlaces(places, 'a')[0].value, 'Ambato');
  assert.deepEqual(
    filterPlaces(places, 'ced').map(({ value }) => value),
    ['Salcedo'],
  );
  assert.deepEqual(
    filterPlaces(places, 'cotopaxi').map(({ value }) => value),
    ['Latacunga', 'Salcedo'],
  );
  assert.deepEqual(
    filterPlaces(places, 'manabi').map(({ value }) => value),
    ['Olmedo (Manabí)'],
  );
  assert.equal(filterPlaces(places, '').length, 6);
  assert.equal(filterPlaces(places, '', 2).length, 2);
  assert.deepEqual(filterPlaces(places, 'zzz'), []);
});

test('resuelve solo textos que coinciden con un lugar del catálogo', () => {
  assert.equal(resolvePlace(places, ' ambato ').value, 'Ambato');
  assert.equal(resolvePlace(places, 'olmedo (manabi)').value, 'Olmedo (Manabí)');
  assert.equal(resolvePlace(places, 'Olmedo'), null);
  assert.equal(resolvePlace(places, 'Ambat'), null);
  assert.equal(resolvePlace(places, ''), null);
});

test('exige lugares del catálogo y distintos para buscar', () => {
  const route = (origin, destination) => validateRoute({ origin, destination }, places);
  assert.equal(route('Ambato', 'Quito'), null);
  assert.deepEqual(route('', 'Quito'), { field: 'origin', code: 'origin-missing' });
  assert.deepEqual(route('Ambato', ' '), { field: 'destination', code: 'destination-missing' });
  assert.deepEqual(route('Ambatu', 'Quito'), { field: 'origin', code: 'origin-unknown' });
  assert.deepEqual(route('Ambato', 'Kito'), { field: 'destination', code: 'destination-unknown' });
  assert.deepEqual(route('Ambato', 'AMBATO'), { field: 'destination', code: 'same' });
});

test('sin catálogo permite texto libre pero sigue rechazando el mismo origen y destino', () => {
  assert.equal(validateRoute({ origin: 'Salcedo', destination: 'Latacunga' }, null), null);
  assert.deepEqual(validateRoute({ origin: 'Salcedo', destination: 'salcedo' }, null), {
    field: 'destination',
    code: 'same',
  });
});

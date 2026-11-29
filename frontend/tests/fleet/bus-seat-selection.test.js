import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeatSelection } from '../../src/fleet/bus-seat-selection.js';
const types = [
  {
    id: 'normal',
    systemCode: 'NORMAL',
    name: 'Normal',
    color: '#2563EB',
    pricingCategory: 'NORMAL',
    status: 'ACTIVE',
  },
  {
    id: 'executive',
    name: 'Ejecutivo',
    color: '#123456',
    pricingCategory: 'VIP',
    status: 'ACTIVE',
  },
];
const layout = {
  decks: [
    {
      number: 2,
      elements: [
        { kind: 'SEAT', key: 'a', label: 1 },
        { kind: 'AISLE', key: 'aisle' },
        { kind: 'SEAT', key: 'b', label: 2 },
      ],
    },
    { number: 1, elements: [{ kind: 'SEAT', key: 'c', label: 3 }] },
  ],
};
const create = () => createSeatSelection(layout, types);
test('seleccionar no cambia tipo ni oferta y no asigna pasillos', () => {
  const model = create();
  model.toggle('a');
  assert.equal(model.snapshot()[0].selected, true);
  assert.deepEqual(model.data(), {
    disabledSeatKeys: [],
    accessibleSeatKeys: [],
    seatTypeAssignments: [
      { layoutSeatKey: 'a', seatTypeId: 'normal' },
      { layoutSeatKey: 'b', seatTypeId: 'normal' },
      { layoutSeatKey: 'c', seatTypeId: 'normal' },
    ],
  });
  assert.throws(() => model.toggle('aisle'));
});
test('aplica tipo a grupo de varios pisos y conserva los demás', () => {
  const model = create();
  model.toggle('a');
  model.toggle('c');
  assert.equal(model.applyType('executive'), 2);
  assert.deepEqual(
    model.data().seatTypeAssignments.map((s) => s.seatTypeId),
    ['executive', 'normal', 'executive'],
  );
  assert.equal(model.snapshot().filter((s) => s.selected).length, 2);
});
test('no vender y volver a ofrecer no cambian el tipo aplicado', () => {
  const model = create();
  model.toggle('a');
  model.toggle('b');
  model.applyType('executive');
  model.setDisabled(true);
  assert.deepEqual(model.data().disabledSeatKeys, ['a', 'b']);
  assert.equal(model.snapshot().filter((s) => s.offered).length, 1);
  model.setDisabled(false);
  assert.deepEqual(model.data().disabledSeatKeys, []);
  assert.equal(model.snapshot()[0].typeId, 'executive');
});
test('limpiar selección conserva cambios y seleccionar piso no borra otro piso', () => {
  const model = create();
  model.selectAll(2);
  model.applyType('executive');
  model.selectAll(1);
  assert.equal(model.snapshot().filter((s) => s.selected).length, 3);
  model.clear();
  assert.equal(
    model.snapshot().some((s) => s.selected),
    false,
  );
  assert.equal(model.snapshot()[0].typeId, 'executive');
});
test('rechaza acciones vacías o tipo desconocido sin modificar parcialmente', () => {
  const model = create();
  assert.throws(() => model.applyType('executive'));
  assert.throws(() => model.setDisabled(true));
  model.selectAll();
  const before = model.data();
  assert.throws(() => model.applyType('unknown'));
  assert.deepEqual(model.data(), before);
});
test('accesible no se vende ni recibe tipo; volver a ordinario restaura tipo y exclusión anteriores', () => {
  const model = create();
  model.toggle('a');
  model.applyType('executive');
  model.setDisabled(true);
  model.setAccessible(true);
  assert.deepEqual(model.data().accessibleSeatKeys, ['a']);
  assert.equal(
    model.data().seatTypeAssignments.some((s) => s.layoutSeatKey === 'a'),
    false,
  );
  assert.throws(() => model.setDisabled(false));
  assert.throws(() => model.applyType('normal'));
  model.setAccessible(false);
  assert.equal(model.snapshot()[0].typeId, 'executive');
  assert.equal(model.snapshot()[0].offered, false);
});
test('un grupo mixto accesible no recibe una aplicación parcial', () => {
  const model = create();
  model.toggle('a');
  model.setAccessible(true);
  model.toggle('b');
  assert.throws(() => model.applyType('executive'));
  assert.equal(model.snapshot()[1].typeId, 'normal');
});
test('actualizar catálogo preserva selección y no ofrecidos; exige sustituir tipo inactivo', () => {
  const model = create();
  model.toggle('a');
  model.applyType('executive');
  model.setDisabled(true);
  model.replaceTypes([types[0]]);
  assert.equal(model.snapshot()[0].selected, true);
  assert.equal(model.snapshot()[0].disabled, true);
  assert.equal(model.snapshot()[0].unavailable, true);
  assert.throws(() => model.data());
  model.applyType('normal');
  assert.deepEqual(model.data().disabledSeatKeys, ['a']);
});
test('refresco sin Normal no destruye el catálogo y una plantilla nueva reinicia el estado', () => {
  const model = create();
  assert.throws(() => model.replaceTypes([]));
  model.selectAll();
  model.applyType('executive');
  assert.equal(model.hasChanges(), true);
  assert.equal(create().hasChanges(), false);
});

test('permite corregir un grupo completamente no ofrecido antes de enviar el alta', () => {
  const model = create();
  model.selectAll();
  model.setDisabled(true);
  assert.throws(() => model.data(), /al menos un asiento/);
  model.clear();
  model.toggle('a');
  model.setDisabled(false);
  assert.deepEqual(model.data().disabledSeatKeys, ['b', 'c']);
});

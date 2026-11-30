const { customSeatLayout } = require('../../../src/modules/fleet/domain/custom-seat-layout');
const manage = require('../../../src/modules/fleet/application/manage-seat-layouts');
const id = 'a1111111-1111-4111-8111-111111111111';
const actor = { role: 'COOPERATIVE_ADMIN', cooperative_id: id };
const seat = (key, row, column, label) => ({
  key,
  kind: 'SEAT',
  row,
  column,
  label,
  category: 'NORMAL',
  rowSpan: 1,
  columnSpan: 1,
});
const input = () => ({
  name: 'Mi bus',
  decks: [{ number: 1, rows: 2, columns: 5, elements: [seat('a', 0, 0, 1), seat('b', 1, 2, 2)] }],
});
test('acepta asiento central solo al fondo y deriva capacidad e inmutabilidad', () => {
  const data = input();
  const layout = customSeatLayout(data, id, 1);
  expect(layout.capacity).toBe(2);
  expect(layout.arrangement).toBe('CUSTOM');
  data.decks[0].elements[0].label = 9;
  expect(layout.decks[0].elements[0].label).toBe(1);
  expect(Object.isFrozen(layout.decks[0].elements[0])).toBe(true);
});
test('admite cinco asientos al fondo y huecos sin capacidad comercial', () => {
  const data = input();
  data.decks[0].elements = Array.from({ length: 5 }, (_, c) => seat('s' + c, 1, c, c + 1));
  data.decks[0].elements.push({
    key: 'empty',
    kind: 'EMPTY',
    row: 0,
    column: 0,
    rowSpan: 1,
    columnSpan: 1,
  });
  expect(customSeatLayout(data, id, 1).capacity).toBe(5);
});
test.each([
  ['central regular', (d) => (d.decks[0].elements[1].row = 0)],
  ['solapamiento', (d) => (d.decks[0].elements[1] = seat('b', 0, 0, 2))],
  ['fuera', (d) => (d.decks[0].elements[1].column = 5)],
  ['seis columnas', (d) => (d.decks[0].columns = 6)],
  ['filas excesivas', (d) => (d.decks[0].rows = 31)],
  ['etiqueta repetida', (d) => (d.decks[0].elements[1].label = 1)],
  ['hueco de numeración', (d) => (d.decks[0].elements[1].label = 3)],
  ['clave repetida', (d) => (d.decks[0].elements[1].key = 'a')],
  ['tenant inyectado', (d) => (d.cooperative_id = id)],
  ['nombre vacío', (d) => (d.name = ' ')],
  ['piso sin asientos', (d) => (d.decks[0].elements = [])],
])('rechaza %s', (_name, change) => {
  const data = input();
  change(data);
  expect(() => customSeatLayout(data, id, 1)).toThrow(
    expect.objectContaining({ code: 'SEAT_LAYOUT_INVALID', httpStatus: 400 }),
  );
});
test('dos pisos comparten numeración y claves únicas', () => {
  const data = input();
  data.decks = [
    { number: 2, rows: 1, columns: 5, elements: [seat('u', 0, 0, 1)] },
    { number: 1, rows: 1, columns: 5, elements: [seat('l', 0, 4, 2)] },
  ];
  expect(customSeatLayout(data, id, 1).capacity).toBe(2);
  data.decks[1].elements[0].label = 1;
  expect(() => customSeatLayout(data, id, 1)).toThrow();
});
test('no accede al repositorio sin identidad autorizada', async () => {
  const repository = { list: jest.fn() };
  const use = manage({ repository });
  await expect(use.list({ role: 'CLERK', cooperative_id: id })).rejects.toMatchObject({
    httpStatus: 403,
  });
  expect(repository.list).not.toHaveBeenCalled();
});
test('una actualización concurrente comunica conflicto y conserva la versión esperada', async () => {
  const repository = {
    find: jest.fn().mockResolvedValue({ id }),
    save: jest.fn().mockResolvedValue(null),
  };
  const use = manage({ repository });
  await expect(use.update(id, { ...input(), expectedVersion: 1 }, actor)).rejects.toMatchObject({
    code: 'SEAT_LAYOUT_CONFLICT',
  });
  expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ version: 2 }), id, 1);
});

test('una referencia malformada no llega al parámetro UUID de PostgreSQL ni persiste el bus', async () => {
  const createBus = require('../../../src/modules/fleet/application/create-bus.use-case');
  const { busRequest } = require('../../helpers/fleet-bus');
  const data = busRequest({ cooperativeId: id, busGroupId: id }).data;
  data.seatLayoutId = '-'.repeat(36);
  const layoutRepository = { find: jest.fn() };
  const persist = jest.fn();
  const execute = createBus({ catalog: { list: async () => [] }, layoutRepository, persist });
  await expect(execute({ data, photos: [] }, actor)).rejects.toMatchObject({
    code: 'SEAT_LAYOUT_NOT_FOUND',
  });
  expect(layoutRepository.find).not.toHaveBeenCalled();
  expect(persist).not.toHaveBeenCalled();
});

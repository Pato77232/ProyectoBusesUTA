const { randomUUID } = require('node:crypto');
const {
  seatTypeData,
  seatTypeStatus,
  assignments,
} = require('../../../src/modules/fleet/domain/seat-type');
const management = require('../../../src/modules/fleet/application/seat-type-management');
const actor = { role: 'COOPERATIVE_ADMIN', cooperative_id: randomUUID() };
test('normaliza nombre Unicode y color sin cambiar acentos', () => {
  expect(seatTypeData({ name: '  Cómodo ', color: '#ab01ef', pricingCategory: 'VIP' })).toEqual({
    name: 'Cómodo',
    nameKey: 'cómodo',
    color: '#AB01EF',
    pricingCategory: 'VIP',
  });
});
test.each([
  {},
  { name: ' ', color: '#000000', pricingCategory: 'NORMAL' },
  { name: 'x'.repeat(51), color: '#000000', pricingCategory: 'NORMAL' },
  { name: 'Ejecutivo', color: 'red', pricingCategory: 'NORMAL' },
  { name: 'Ejecutivo', color: '#000000', pricingCategory: 'CUSTOM' },
  { name: 'Ejecutivo', color: '#000000', pricingCategory: 'VIP', cooperative_id: randomUUID() },
])('rechaza entradas inválidas sin aceptar tenant del cuerpo %j', (input) => {
  expect(() => seatTypeData(input)).toThrow();
});
test('una edición no permite cambiar tratamiento ni identidad', () => {
  expect(() => seatTypeData({ pricingCategory: 'VIP' }, true)).toThrow();
  expect(() => seatTypeData({ id: randomUUID() }, true)).toThrow();
  expect(seatTypeData({ color: '#abcdef' }, true)).toEqual({ color: '#ABCDEF' });
});
test('una posición no puede tener dos tipos', () => {
  const value = { layoutSeatKey: 'seat-1', seatTypeId: randomUUID() };
  expect(() => assignments([value, value])).toThrow();
});
test('estado tiene contrato cerrado', () => {
  expect(seatTypeStatus({ status: 'INACTIVE' })).toBe('INACTIVE');
  expect(() => seatTypeStatus({ status: 'DELETED' })).toThrow();
});
test.each(['SYSTEM_ADMIN', 'CLERK', 'CUSTOMER', null])(
  'no gestiona catálogo con rol %s',
  async (role) => {
    const repository = { list: jest.fn() };
    await expect(management({ repository }).list({}, { ...actor, role })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(repository.list).not.toHaveBeenCalled();
  },
);
test('usa exclusivamente cooperativa de la identidad y propaga fallos', async () => {
  const error = new Error('sin conexión');
  const repository = { create: jest.fn().mockRejectedValue(error) };
  await expect(
    management({ repository }).create(
      { name: 'Ejecutivo', color: '#123456', pricingCategory: 'VIP' },
      actor,
    ),
  ).rejects.toBe(error);
  expect(repository.create).toHaveBeenCalledWith(
    actor.cooperative_id,
    expect.objectContaining({ name: 'Ejecutivo', pricingCategory: 'VIP' }),
  );
});

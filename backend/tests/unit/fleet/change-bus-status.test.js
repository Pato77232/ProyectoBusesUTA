// FLEET-11 (CRF-000001): cambio del estado operativo del bus.
const changeBusStatus = require('../../../src/modules/fleet/application/change-bus-status.use-case');
const { readBusStatusChange } = require('../../../src/modules/fleet/domain/bus-status');

const ACTOR = {
  role: 'COOPERATIVE_ADMIN',
  cooperative_id: '11111111-1111-4111-8111-111111111111',
};
const BUS_ID = '22222222-2222-4222-8222-222222222222';

test.each(['ACTIVE', 'INACTIVE'])('cambia el bus del tenant autenticado a %s', async (status) => {
  const repository = { updateStatus: jest.fn().mockResolvedValue({ id: BUS_ID, status }) };
  const execute = changeBusStatus({ repository });

  await expect(execute({ busId: BUS_ID, input: { status } }, ACTOR)).resolves.toEqual({
    id: BUS_ID,
    status,
  });
  expect(repository.updateStatus).toHaveBeenCalledWith(BUS_ID, ACTOR.cooperative_id, status);
});

test.each([
  undefined,
  { role: 'CLERK', cooperative_id: ACTOR.cooperative_id },
  { role: 'COOPERATIVE_ADMIN' },
])('rechaza actores sin permiso antes de escribir', async (actor) => {
  const repository = { updateStatus: jest.fn() };
  const execute = changeBusStatus({ repository });

  await expect(
    execute({ busId: BUS_ID, input: { status: 'INACTIVE' } }, actor),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(repository.updateStatus).not.toHaveBeenCalled();
});

test('un identificador malformado responde como bus inexistente', async () => {
  const repository = { updateStatus: jest.fn() };
  const execute = changeBusStatus({ repository });

  await expect(
    execute({ busId: 'no-es-uuid', input: { status: 'INACTIVE' } }, ACTOR),
  ).rejects.toMatchObject({ code: 'BUS_NOT_FOUND' });
  expect(repository.updateStatus).not.toHaveBeenCalled();
});

test('un bus de otra cooperativa o inexistente responde como no encontrado', async () => {
  const repository = { updateStatus: jest.fn().mockResolvedValue(null) };
  const execute = changeBusStatus({ repository });

  await expect(
    execute({ busId: BUS_ID, input: { status: 'INACTIVE' } }, ACTOR),
  ).rejects.toMatchObject({ code: 'BUS_NOT_FOUND' });
});

test.each([
  undefined,
  null,
  [],
  {},
  { status: 'inactive' },
  { status: 'RETIRED' },
  { status: 'INACTIVE', cooperativeId: ACTOR.cooperative_id },
])('rechaza el cuerpo %p con BUS_STATUS_INVALID', (input) => {
  expect(() => readBusStatusChange(input)).toThrow(
    expect.objectContaining({ code: 'BUS_STATUS_INVALID' }),
  );
});

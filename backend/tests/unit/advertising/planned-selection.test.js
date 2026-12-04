const serviceFor = require('../../../src/modules/advertising/application/advertising');
const { randomUUID } = require('node:crypto');
const actor = { id: randomUUID(), cooperative_id: randomUUID(), role: 'COOPERATIVE_ADMIN' };
test('rechaza escritura manual sin consultar persistencia', async () => {
  const repository = { activate: jest.fn() };
  await expect(
    serviceFor(repository, { list: jest.fn() }).activate(
      { origin: 'Ambato', destination: 'Quito' },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'ADVERTISING_INVALID' });
  expect(repository.activate).not.toHaveBeenCalled();
});
test('solo usa geografía y viaje elegible obtenidos del servidor', async () => {
  const tripId = randomUUID();
  const selected = {
    tripId,
    origin: 'Ambato',
    destination: 'Quito',
    originCode: '1801',
    destinationCode: '1701',
  };
  const repository = { activate: jest.fn().mockResolvedValue({ status: 'CREATED' }) };
  const planned = { list: jest.fn().mockResolvedValue([selected]) };
  await serviceFor(repository, planned).activate({ tripId }, actor);
  expect(planned.list).toHaveBeenCalledWith(actor.cooperative_id, tripId);
  expect(repository.activate).toHaveBeenCalledWith(
    expect.objectContaining({ ...selected, cooperativeId: actor.cooperative_id }),
  );
});
test('rechaza un viaje ajeno o que dejó de ser comercializable', async () => {
  const repository = { activate: jest.fn() };
  await expect(
    serviceFor(repository, { list: async () => [] }).activate({ tripId: randomUUID() }, actor),
  ).rejects.toMatchObject({ code: 'ADVERTISING_TRIP_UNAVAILABLE' });
  expect(repository.activate).not.toHaveBeenCalled();
});

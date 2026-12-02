const listCooperativesForExport = require('../../../src/modules/tenants/application/list-cooperatives-for-export.use-case');

test('el administrador del sistema puede consultar el catálogo para exportar', async () => {
  const cooperatives = [{ id: 'cooperative-id', name: 'UTA' }];
  const repository = { listForExport: jest.fn().mockResolvedValue(cooperatives) };
  const list = listCooperativesForExport({ repository });

  await expect(list({ role: 'SYSTEM_ADMIN' })).resolves.toBe(cooperatives);
  expect(repository.listForExport).toHaveBeenCalledTimes(1);
});

test.each([undefined, { role: 'CUSTOMER' }, { role: 'COOPERATIVE_ADMIN' }, { role: 'CLERK' }])(
  'rechaza exportación para actor no autorizado: %j',
  async (actor) => {
    const repository = { listForExport: jest.fn() };
    const list = listCooperativesForExport({ repository });

    await expect(list(actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(repository.listForExport).not.toHaveBeenCalled();
  },
);

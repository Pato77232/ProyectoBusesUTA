const { createCooperativeData } = require('../../../src/modules/tenants/domain/cooperative');
const { createCooperativeUpdateData } = require('../../../src/modules/tenants/domain/cooperative');
// TENANTS-02: el alta aislada se sustituyó por el alta conjunta con su administrador.
const registerCooperative = require('../../../src/modules/tenants/application/register-cooperative.use-case');
const listCooperatives = require('../../../src/modules/tenants/application/list-cooperatives.use-case');
const PgCooperativeRepository = require('../../../src/modules/tenants/infrastructure/pg-cooperative.repository');
// VALID-01 (CRF-000011): RUC con dígito verificador válido; las altas por la API ya lo exigen.
const valid = { name: 'Cooperativa de prueba', ruc: '1791000013001' };
test('normaliza textos, conserva ceros de RUC y convierte opcionales vacíos en null', () => {
  expect(
    createCooperativeData({
      name: ' Bus UTA ',
      ruc: ' 0990004196001 ',
      email: ' TEST@EXAMPLE.EC ',
      phone: ' ',
      address: null,
    }),
  ).toEqual({
    name: 'Bus UTA',
    ruc: '0990004196001',
    email: 'test@example.ec',
    phone: null,
    address: null,
  });
});
test.each([
  null,
  [],
  {},
  { ...valid, name: ' ' },
  { ...valid, ruc: 1234567890123 },
  { ...valid, ruc: '123' },
  { ...valid, ruc: '123456789012x' },
  { ...valid, email: 'bad' },
  { ...valid, phone: 12 },
  { ...valid, id: 'client-id' },
])('rechaza datos inválidos: %j', (input) => {
  expect(() => createCooperativeData(input)).toThrow('VALIDATION_ERROR');
});
test('valida campos parciales y normaliza opcionales para editar una cooperativa', () => {
  expect(
    createCooperativeUpdateData({ email: ' CONTACTO@EXAMPLE.EC ', address: ' Ambato ' }),
  ).toEqual({ email: 'contacto@example.ec', address: 'Ambato' });
  expect(() => createCooperativeUpdateData({})).toThrow('VALIDATION_ERROR');
  expect(() => createCooperativeUpdateData({ status: 'INACTIVE' })).toThrow('VALIDATION_ERROR');
});
const admin = { email: 'admin@example.ec', password: 'contraseña larga de prueba' };
const adminAccounts = () => ({
  prepare: jest.fn().mockResolvedValue({ email: admin.email, passwordHash: 'hash' }),
  insert: jest.fn(),
});
test('caso de uso persiste solo datos normalizados para SYSTEM_ADMIN', async () => {
  const repository = {
    createWithAdmin: jest
      .fn()
      .mockResolvedValue({ cooperative: { id: 'generated' }, admin: { id: 'admin' } }),
  };
  await expect(
    registerCooperative({ repository, adminAccounts: adminAccounts() })(
      { cooperative: valid, admin },
      { role: 'SYSTEM_ADMIN' },
    ),
  ).resolves.toEqual({ cooperative: { id: 'generated' }, admin: { id: 'admin' } });
  expect(repository.createWithAdmin).toHaveBeenCalledWith(
    { ...valid, email: null, phone: null, address: null },
    expect.any(Function),
  );
});
test.each([undefined, { role: 'CUSTOMER' }, { role: 'CLERK' }, { role: 'COOPERATIVE_ADMIN' }])(
  'caso de uso rechaza actor no autorizado: %j',
  async (actor) => {
    const repository = { createWithAdmin: jest.fn() };
    const accounts = adminAccounts();
    await expect(
      registerCooperative({ repository, adminAccounts: accounts })(
        { cooperative: valid, admin },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(repository.createWithAdmin).not.toHaveBeenCalled();
    expect(accounts.prepare).not.toHaveBeenCalled();
  },
);
test('repositorio traduce solo duplicado de RUC y conserva otros errores', async () => {
  const pool = {
    query: jest.fn().mockRejectedValue({ code: '23505', constraint: 'cooperatives_ruc_unique' }),
  };
  const repository = new PgCooperativeRepository(pool);
  await expect(repository.create(createCooperativeData(valid))).rejects.toMatchObject({
    code: 'COOPERATIVE_ALREADY_EXISTS',
  });
  const failure = new Error('database unavailable');
  pool.query.mockRejectedValue(failure);
  await expect(repository.create(createCooperativeData(valid))).rejects.toBe(failure);
});

test('listado solo consulta el repositorio para SYSTEM_ADMIN', async () => {
  const repository = {
    listSummary: jest
      .fn()
      .mockResolvedValue([{ id: 'id', name: 'UTA', ruc: '0012345678901', status: 'ACTIVE' }]),
  };
  const list = listCooperatives({ repository });
  await expect(list({ role: 'SYSTEM_ADMIN' })).resolves.toHaveLength(1);
  expect(repository.listSummary).toHaveBeenCalledTimes(1);
  for (const role of ['CUSTOMER', 'CLERK', 'COOPERATIVE_ADMIN']) {
    await expect(list({ role })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  }
  expect(repository.listSummary).toHaveBeenCalledTimes(1);
});

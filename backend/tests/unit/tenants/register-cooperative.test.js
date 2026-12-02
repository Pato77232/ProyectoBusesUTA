// TENANTS-02 (CRF-000012): alta conjunta de cooperativa y administrador.
const registerCooperative = require('../../../src/modules/tenants/application/register-cooperative.use-case');
const { readAdminCredentials } = require('../../../src/modules/auth/domain/admin-credentials');
const createCooperativeAdminAccounts = require('../../../src/modules/auth/application/cooperative-admin-accounts');

const ACTOR = { role: 'SYSTEM_ADMIN' };
// VALID-01 (CRF-000011): RUC con dígito verificador válido; las altas por la API ya lo exigen.
const cooperative = { name: 'Cooperativa UTA', ruc: '1791000013001' };
const admin = { email: ' Admin@Example.EC ', password: 'contraseña larga de prueba' };

function setup() {
  const adminAccounts = {
    prepare: jest.fn().mockResolvedValue({ email: 'admin@example.ec', passwordHash: 'hash' }),
    insert: jest.fn().mockResolvedValue({ id: 'admin-id' }),
  };
  const repository = {
    createWithAdmin: jest.fn(async (data, createAdmin) => ({
      cooperative: { id: 'coop-id', ...data },
      admin: await createAdmin('cliente-de-transaccion', 'coop-id'),
    })),
  };
  return { adminAccounts, repository, execute: registerCooperative({ repository, adminAccounts }) };
}

test('crea la cuenta con el cliente de la transacción y la cooperativa creada', async () => {
  const { adminAccounts, execute } = setup();

  const result = await execute({ cooperative, admin }, ACTOR);

  expect(result).toEqual({
    cooperative: { id: 'coop-id', ...cooperative, email: null, phone: null, address: null },
    admin: { id: 'admin-id' },
  });
  expect(adminAccounts.insert).toHaveBeenCalledWith('cliente-de-transaccion', {
    email: 'admin@example.ec',
    passwordHash: 'hash',
    cooperativeId: 'coop-id',
  });
});

test('cifra la contraseña antes de abrir la transacción', async () => {
  const { adminAccounts, repository, execute } = setup();
  await execute({ cooperative, admin }, ACTOR);
  expect(adminAccounts.prepare.mock.invocationCallOrder[0]).toBeLessThan(
    repository.createWithAdmin.mock.invocationCallOrder[0],
  );
});

test.each([
  undefined,
  {},
  { cooperative },
  { admin },
  { cooperative, admin, cooperativeId: 'elegida-por-el-cliente' },
  { cooperative: { ...cooperative, ruc: '123' }, admin },
])('rechaza el cuerpo %j sin cifrar ni escribir', async (input) => {
  const { adminAccounts, repository, execute } = setup();
  await expect(execute(input, ACTOR)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  expect(adminAccounts.prepare).not.toHaveBeenCalled();
  expect(repository.createWithAdmin).not.toHaveBeenCalled();
});

test('credenciales inválidas del administrador se informan sin abrir la transacción', async () => {
  const { adminAccounts, repository, execute } = setup();
  adminAccounts.prepare.mockRejectedValue(
    Object.assign(new Error('x'), { code: 'ADMIN_VALIDATION_ERROR' }),
  );
  await expect(execute({ cooperative, admin }, ACTOR)).rejects.toMatchObject({
    name: 'CooperativeError',
    code: 'ADMIN_VALIDATION_ERROR',
  });
  expect(repository.createWithAdmin).not.toHaveBeenCalled();
});

test('un correo ocupado se traduce a ADMIN_ALREADY_EXISTS y otros fallos se propagan', async () => {
  const { repository, execute } = setup();
  repository.createWithAdmin.mockRejectedValueOnce(
    Object.assign(new Error('x'), { code: 'ADMIN_ALREADY_EXISTS' }),
  );
  await expect(execute({ cooperative, admin }, ACTOR)).rejects.toMatchObject({
    name: 'CooperativeError',
    code: 'ADMIN_ALREADY_EXISTS',
  });
  const failure = new Error('base de datos caída');
  repository.createWithAdmin.mockRejectedValueOnce(failure);
  await expect(execute({ cooperative, admin }, ACTOR)).rejects.toBe(failure);
});

describe('credenciales del administrador', () => {
  test('normaliza el correo y conserva la contraseña', () => {
    expect(readAdminCredentials(admin)).toEqual({
      email: 'admin@example.ec',
      password: admin.password,
    });
  });

  test.each([
    null,
    [],
    { email: 'admin@example.ec' },
    { email: 'sin-arroba', password: admin.password },
    { email: 'admin@example.ec', password: 'corta' },
    { email: 'admin@example.ec', password: 'x'.repeat(129) },
    { ...admin, role: 'SYSTEM_ADMIN' },
  ])('rechaza %j con ADMIN_VALIDATION_ERROR', (input) => {
    expect(() => readAdminCredentials(input)).toThrow(
      expect.objectContaining({ code: 'ADMIN_VALIDATION_ERROR' }),
    );
  });

  test('prepare cifra y no devuelve la contraseña en claro', async () => {
    const hasher = { hash: jest.fn().mockResolvedValue('hash-seguro') };
    const accounts = createCooperativeAdminAccounts({ repository: {}, hasher });
    const prepared = await accounts.prepare(admin);
    expect(prepared).toEqual({ email: 'admin@example.ec', passwordHash: 'hash-seguro' });
    expect(hasher.hash).toHaveBeenCalledWith(admin.password);
  });
});

// VALID-01 (CRF-000011): el campo del administrador llega con su ruta en el cuerpo.
describe('campo informado del administrador', () => {
  test.each([
    [{ email: 'sin-arroba', password: admin.password }, 'email'],
    [{ email: 'admin@example.ec', password: 'corta' }, 'password'],
  ])('%j informa %s', (input, field) => {
    expect(() => readAdminCredentials(input)).toThrow(expect.objectContaining({ field }));
  });

  test('el caso de uso antepone admin. al campo', async () => {
    const { adminAccounts, execute } = setup();
    adminAccounts.prepare.mockRejectedValue(
      Object.assign(new Error('x'), { code: 'ADMIN_VALIDATION_ERROR', field: 'password' }),
    );
    await expect(execute({ cooperative, admin }, ACTOR)).rejects.toMatchObject({
      code: 'ADMIN_VALIDATION_ERROR',
      field: 'admin.password',
    });
  });
});

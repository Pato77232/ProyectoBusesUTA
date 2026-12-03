// CRF-000030 T1a: rol chofer (DRIVER) como personal de una cooperativa.
const createDriver = require('../../../src/modules/auth/application/create-driver.use-case');
const createAuthenticate = require('../../../src/modules/auth/application/authenticate.use-case');
const {
  assertIdentity,
  COOPERATIVE_ROLES,
  ROLES,
} = require('../../../src/modules/auth/domain/identity');

const driverSession = (overrides = {}) => ({
  id: 'u',
  email: 'chofer@example.ec',
  role: 'DRIVER',
  cooperative_id: 'c',
  cooperative_status: 'ACTIVE',
  expires_at: new Date(Date.now() + 10000),
  revoked_at: null,
  ...overrides,
});
const tokens = { verify: () => ({ sid: 's', sub: 'u', role: 'DRIVER', cooperative_id: 'c' }) };

test('crea el chofer con correo normalizado en la cooperativa recibida', async () => {
  const hasher = { hash: jest.fn().mockResolvedValue('hash') };
  const repository = {
    createDriver: jest.fn().mockResolvedValue({
      id: 'user-id',
      email: 'chofer@example.ec',
      role: 'DRIVER',
      cooperative_id: 'cooperative-id',
      password_hash: 'hash',
    }),
  };
  const result = await createDriver({ repository, hasher })({
    cooperativeId: 'cooperative-id',
    email: ' CHOFER@EXAMPLE.EC ',
    password: ' contraseña con espacios ',
  });
  expect(hasher.hash).toHaveBeenCalledWith(' contraseña con espacios ');
  expect(repository.createDriver).toHaveBeenCalledWith({
    cooperativeId: 'cooperative-id',
    email: 'chofer@example.ec',
    passwordHash: 'hash',
  });
  expect(result).toEqual({
    id: 'user-id',
    email: 'chofer@example.ec',
    role: 'DRIVER',
    cooperative_id: 'cooperative-id',
  });
});

test('un error de hash impide crear el chofer', async () => {
  const repository = { createDriver: jest.fn() };
  const error = new Error('hash failed');
  await expect(
    createDriver({ repository, hasher: { hash: () => Promise.reject(error) } })({
      cooperativeId: 'cooperative-id',
      email: 'chofer@example.ec',
      password: 'contraseña ficticia larga',
    }),
  ).rejects.toBe(error);
  expect(repository.createDriver).not.toHaveBeenCalled();
});

test('DRIVER es un rol interno: exige cooperativa', () => {
  expect(ROLES).toContain('DRIVER');
  expect(COOPERATIVE_ROLES).toEqual(['COOPERATIVE_ADMIN', 'CLERK', 'DRIVER']);
  expect(() => assertIdentity({ role: 'DRIVER', cooperative_id: 'c' })).not.toThrow();
  expect(() => assertIdentity({ role: 'DRIVER', cooperative_id: null })).toThrow(
    expect.objectContaining({ code: 'UNAUTHENTICATED' }),
  );
});

test('la sesión del chofer autentica con su cooperativa activa', async () => {
  const repository = { findSession: async () => driverSession() };
  await expect(createAuthenticate({ tokens, repository })('token')).resolves.toEqual({
    user: { id: 'u', email: 'chofer@example.ec', role: 'DRIVER', cooperative_id: 'c' },
    sid: 's',
  });
});

test('la sesión del chofer se bloquea si su cooperativa está inactiva', async () => {
  const repository = {
    findSession: async () => driverSession({ cooperative_status: 'INACTIVE' }),
  };
  await expect(createAuthenticate({ tokens, repository })('token')).rejects.toMatchObject({
    code: 'UNAUTHENTICATED',
  });
});

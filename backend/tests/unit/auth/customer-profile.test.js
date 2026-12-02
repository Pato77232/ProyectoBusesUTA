// CRF-000023 (C-23): perfil del cliente, registro con perfil y guardado.
const {
  createEssentials,
  createBilling,
  createCustomerProfile,
} = require('../../../src/modules/auth/domain/customer-profile');
const createRegister = require('../../../src/modules/auth/application/register-customer.use-case');
const createProfiles = require('../../../src/modules/auth/application/customer-profile.use-case');

const TODAY = '2026-12-02';
const CEDULA = '1710034065';
const OTHER_CEDULA = '0926687856';
const RUC = '0990004196001';
const essentials = {
  fullName: ' Ana Pérez ',
  identificationNumber: CEDULA,
  birthDate: '1990-05-04',
};
const billing = {
  identification: RUC,
  name: 'Comercial Ana S.A.',
  address: 'Av. Cevallos y Montalvo, Ambato',
  phone: '099 123 4567',
  email: 'FACTURAS@EXAMPLE.EC',
};
const fieldOf = (action) => {
  try {
    action();
  } catch (error) {
    return [error.code, error.field];
  }
  return null;
};

test('normaliza los datos fundamentales válidos', () => {
  expect(createEssentials(essentials, { today: TODAY })).toEqual({
    fullName: 'Ana Pérez',
    identificationNumber: CEDULA,
    birthDate: '1990-05-04',
  });
});

test.each([
  [{ fullName: '' }, 'fullName'],
  [{ fullName: '12345' }, 'fullName'],
  [{ fullName: 'A'.repeat(121) }, 'fullName'],
  [{ identificationNumber: '1710034066' }, 'identificationNumber'],
  [{ identificationNumber: '0000000000' }, 'identificationNumber'],
  [{ birthDate: '1990-02-30' }, 'birthDate'],
  [{ birthDate: '2030-01-01' }, 'birthDate'],
])('rechaza %j indicando el campo %s', (change, field) => {
  expect(fieldOf(() => createEssentials({ ...essentials, ...change }, { today: TODAY }))).toEqual([
    'VALIDATION_ERROR',
    field,
  ]);
});

test('exige 18 años cumplidos el día del registro', () => {
  expect(
    createEssentials({ ...essentials, birthDate: '2008-12-02' }, { today: TODAY }).birthDate,
  ).toBe('2008-12-02');
  expect(
    fieldOf(() => createEssentials({ ...essentials, birthDate: '2008-12-03' }, { today: TODAY })),
  ).toEqual(['VALIDATION_ERROR', 'birthDate']);
});

test('la facturación vacía es null y la completa se normaliza', () => {
  expect(createBilling(undefined)).toBeNull();
  expect(
    createBilling({ identification: ' ', name: '', address: '', phone: '', email: '' }),
  ).toBeNull();
  expect(createBilling(billing)).toEqual({
    identification: RUC,
    name: 'Comercial Ana S.A.',
    address: 'Av. Cevallos y Montalvo, Ambato',
    phone: '0991234567',
    email: 'facturas@example.ec',
  });
  expect(createBilling({ ...billing, identification: CEDULA }).identification).toBe(CEDULA);
});

test.each([
  [{ address: '' }, 'billing'],
  [{ identification: '0990004197001' }, 'billing.identification'],
  [{ phone: '12345' }, 'billing.phone'],
  [{ email: 'sin-arroba' }, 'billing.email'],
  [{ name: 'x'.repeat(151) }, 'billing.name'],
])('rechaza la facturación %j con el campo %s', (change, field) => {
  expect(fieldOf(() => createBilling({ ...billing, ...change }))).toEqual([
    'VALIDATION_ERROR',
    field,
  ]);
});

test('el perfil rechaza campos desconocidos', () => {
  expect(
    fieldOf(() => createCustomerProfile({ ...essentials, role: 'SYSTEM_ADMIN' }, { today: TODAY })),
  ).toEqual(['VALIDATION_ERROR', undefined]);
});

test('el registro con perfil valida y delega los datos fundamentales', async () => {
  const repository = { createCustomer: jest.fn().mockResolvedValue() };
  const hasher = { hash: jest.fn().mockResolvedValue('digest') };
  await createRegister({ repository, hasher, today: () => TODAY })({
    email: ' A@EXAMPLE.EC ',
    password: 'contraseña extensa',
    profile: essentials,
  });
  expect(repository.createCustomer).toHaveBeenCalledWith({
    email: 'a@example.ec',
    passwordHash: 'digest',
    profile: {
      fullName: 'Ana Pérez',
      identificationNumber: CEDULA,
      birthDate: '1990-05-04',
      billing: null,
    },
  });
});

test('un registro con perfil inválido no crea la cuenta', async () => {
  const repository = { createCustomer: jest.fn() };
  const hasher = { hash: jest.fn() };
  await expect(
    createRegister({ repository, hasher, today: () => TODAY })({
      email: 'a@example.ec',
      password: 'contraseña extensa',
      profile: { ...essentials, birthDate: '2015-01-01' },
    }),
  ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', field: 'birthDate' });
  expect(hasher.hash).not.toHaveBeenCalled();
  expect(repository.createCustomer).not.toHaveBeenCalled();
});

test('leer el perfil indica si está completo', async () => {
  const repository = { findCustomerProfile: jest.fn().mockResolvedValue(null) };
  const profiles = createProfiles({ repository, today: () => TODAY });
  await expect(profiles.read({ id: 'u1', email: 'a@example.ec' })).resolves.toEqual({
    email: 'a@example.ec',
    profile: null,
    complete: false,
  });
});

test('guardar fija la cédula la primera vez y después no permite cambiarla', async () => {
  let stored = null;
  const repository = {
    findCustomerProfile: jest.fn(async () => stored),
    saveCustomerProfile: jest.fn(async (_id, profile) => {
      stored = profile;
    }),
  };
  const profiles = createProfiles({ repository, today: () => TODAY });
  const user = { id: 'u1', email: 'a@example.ec' };
  const saved = await profiles.save(user, { ...essentials, billing });
  expect(saved.complete).toBe(true);
  expect(saved.profile.billing.phone).toBe('0991234567');
  await profiles.save(user, { ...essentials, fullName: 'Ana María Pérez' });
  expect(stored.fullName).toBe('Ana María Pérez');
  expect(stored.billing).toBeNull();
  await expect(
    profiles.save(user, { ...essentials, identificationNumber: OTHER_CEDULA }),
  ).rejects.toMatchObject({ code: 'PROFILE_IDENTIFICATION_LOCKED', field: 'identificationNumber' });
  expect(repository.saveCustomerProfile).toHaveBeenCalledTimes(2);
});

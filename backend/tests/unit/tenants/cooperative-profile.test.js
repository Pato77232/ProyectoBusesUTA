const { createProfileChanges } = require('../../../src/modules/tenants/domain/cooperative-profile');
const {
  getOwnProfile,
  updateOwnProfile,
  setOwnLogo,
} = require('../../../src/modules/tenants/application/cooperative-profile.use-cases');

const cooperativeId = '11111111-1111-4111-8111-111111111111';
const admin = { role: 'COOPERATIVE_ADMIN', cooperative_id: cooperativeId };
const clerk = { role: 'CLERK', cooperative_id: cooperativeId };

test('normaliza un perfil válido y vacía los opcionales', () => {
  expect(
    createProfileChanges({
      name: '  Cooperativa Ambato ',
      phone: '(03) 242-0000',
      address: '   ',
      description: null,
      primaryColor: '#AABBCC',
      secondaryColor: '',
    }),
  ).toEqual({
    name: 'Cooperativa Ambato',
    phone: '032420000',
    address: null,
    description: null,
    primaryColor: '#aabbcc',
    secondaryColor: null,
  });
});

test.each([
  [{ name: 'A' }, 'profile.name'],
  [{ name: 'a'.repeat(121) }, 'profile.name'],
  [{ phone: '0123' }, 'profile.phone'],
  [{ address: 'a'.repeat(201) }, 'profile.address'],
  [{ description: 5 }, 'profile.description'],
  [{ primaryColor: '#abc' }, 'profile.primaryColor'],
  [{ secondaryColor: 'rgb(0,0,0)' }, 'profile.secondaryColor'],
])('rechaza %p indicando el campo', (input, field) => {
  expect(() => createProfileChanges(input)).toThrow(
    expect.objectContaining({ code: 'VALIDATION_ERROR', field }),
  );
});

test.each([null, [], {}, { ruc: '1790011674001' }, { cooperativeId }])(
  'rechaza cuerpos vacíos o con campos no editables: %p',
  (input) => {
    expect(() => createProfileChanges(input)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
  },
);

test('usa siempre la cooperativa de la sesión y valida antes de escribir', async () => {
  const repository = {
    updateProfile: jest.fn().mockResolvedValue({ name: 'Nueva' }),
    findProfile: jest.fn().mockResolvedValue({ name: 'Nueva' }),
  };
  await updateOwnProfile({ repository })({ name: 'Nueva' }, admin);
  expect(repository.updateProfile).toHaveBeenCalledWith(cooperativeId, { name: 'Nueva' });
  await expect(
    updateOwnProfile({ repository })({ primaryColor: 'mal' }, admin),
  ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  expect(repository.updateProfile).toHaveBeenCalledTimes(1);
  await getOwnProfile({ repository })(clerk);
  expect(repository.findProfile).toHaveBeenCalledWith(cooperativeId);
});

test.each([
  [updateOwnProfile, clerk],
  [setOwnLogo, clerk],
  [getOwnProfile, { role: 'SYSTEM_ADMIN' }],
  [getOwnProfile, { role: 'COOPERATIVE_ADMIN' }],
])('rechaza actores sin permiso o sin cooperativa', async (factory, actor) => {
  const repository = {
    findProfile: jest.fn(),
    updateProfile: jest.fn(),
    saveLogo: jest.fn(),
  };
  const run = factory({ repository });
  await expect(
    factory === getOwnProfile ? run(actor) : run({ name: 'Nombre' }, actor),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(repository.updateProfile).not.toHaveBeenCalled();
  expect(repository.saveLogo).not.toHaveBeenCalled();
});

test('un perfil inexistente responde como no encontrado', async () => {
  const repository = { findProfile: jest.fn().mockResolvedValue(null) };
  await expect(getOwnProfile({ repository })(clerk)).rejects.toMatchObject({
    code: 'COOPERATIVE_NOT_FOUND',
  });
});

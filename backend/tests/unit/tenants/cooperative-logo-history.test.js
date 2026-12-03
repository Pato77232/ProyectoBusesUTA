// CRF-000066: logo anterior y restitución; la cooperativa sale siempre de la sesión.
const {
  getOwnPreviousLogo,
  restoreOwnLogo,
} = require('../../../src/modules/tenants/application/cooperative-profile.use-cases');

const cooperativeId = '11111111-1111-4111-8111-111111111111';
const admin = { role: 'COOPERATIVE_ADMIN', cooperative_id: cooperativeId };
const profile = { name: 'Cooperativa Ambato', hasLogo: true, logoVersion: 1 };
const logo = { contentType: 'image/png', bytes: Buffer.from('anterior') };
const repository = (overrides = {}) => ({
  findPreviousLogo: jest.fn(async () => logo),
  restorePreviousLogo: jest.fn(async () => profile),
  ...overrides,
});

test('el administrador consulta y restituye el logo anterior de su propia cooperativa', async () => {
  const repo = repository();
  await expect(getOwnPreviousLogo({ repository: repo })(admin)).resolves.toBe(logo);
  await expect(restoreOwnLogo({ repository: repo })(admin)).resolves.toBe(profile);
  expect(repo.findPreviousLogo).toHaveBeenCalledWith(cooperativeId);
  expect(repo.restorePreviousLogo).toHaveBeenCalledWith(cooperativeId);
});

test.each([
  ['oficinista', { role: 'CLERK', cooperative_id: cooperativeId }],
  ['administrador del sistema', { role: 'SYSTEM_ADMIN', cooperative_id: null }],
  ['cliente', { role: 'CUSTOMER' }],
  ['sin sesión', undefined],
  ['administrador sin cooperativa', { role: 'COOPERATIVE_ADMIN' }],
])('%s no puede consultar ni restituir', async (_name, actor) => {
  const repo = repository();
  await expect(getOwnPreviousLogo({ repository: repo })(actor)).rejects.toMatchObject({
    code: 'FORBIDDEN',
  });
  await expect(restoreOwnLogo({ repository: repo })(actor)).rejects.toMatchObject({
    code: 'FORBIDDEN',
  });
  expect(repo.restorePreviousLogo).not.toHaveBeenCalled();
});

test('sin logo anterior responde PREVIOUS_LOGO_NOT_FOUND', async () => {
  const repo = repository({
    findPreviousLogo: jest.fn(async () => null),
    restorePreviousLogo: jest.fn(async () => null),
  });
  await expect(getOwnPreviousLogo({ repository: repo })(admin)).rejects.toMatchObject({
    code: 'PREVIOUS_LOGO_NOT_FOUND',
  });
  await expect(restoreOwnLogo({ repository: repo })(admin)).rejects.toMatchObject({
    code: 'PREVIOUS_LOGO_NOT_FOUND',
  });
});

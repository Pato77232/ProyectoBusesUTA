const getBranding = require('../../../src/modules/search/application/get-trip-branding');
const profileCases = require('../../../src/modules/tenants/application/cooperative-profile.use-cases');
const input = {
  tripId: '11111111-1111-4111-8111-111111111111',
  query: { fromPosition: '0', toPosition: '1' },
};
const ports = () => ({
  tripSearch: { findOwner: jest.fn(async () => ({ cooperativeId: 'coop-a' })) },
  cooperativeQueries: {
    findByIds: jest.fn(async () => [
      {
        name: 'A',
        status: 'ACTIVE',
        primary_color: '#003388',
        secondary_color: '#ffee00',
        has_logo: true,
        phone: 'privado',
      },
    ]),
  },
});

test('la marca pública proviene del dueño del tramo y proyecta solo identidad visual', async () => {
  const p = ports();
  const { branding } = await getBranding(p)(input);
  expect(p.cooperativeQueries.findByIds).toHaveBeenCalledWith(['coop-a']);
  expect(Object.keys(branding).sort()).toEqual([
    'logoSrc',
    'name',
    'primaryColor',
    'secondaryColor',
  ]);
  expect(branding.primaryColor).toBe('#003388');
  expect(branding.logoSrc).toContain(`${input.tripId}/cooperative-logo?`);
});

test('rechaza cooperativa elegida en query y viajes fuera del contrato comercial', async () => {
  const p = ports();
  await expect(
    getBranding(p)({ ...input, query: { ...input.query, cooperativeId: 'otra' } }),
  ).rejects.toMatchObject({ httpStatus: 404 });
  expect(p.tripSearch.findOwner).not.toHaveBeenCalled();
  p.tripSearch.findOwner.mockResolvedValue(null);
  await expect(getBranding(p)(input)).rejects.toMatchObject({ httpStatus: 404 });
  expect(p.cooperativeQueries.findByIds).not.toHaveBeenCalled();
});

test('chofer lee su cooperativa pero no modifica el perfil', async () => {
  const actor = { role: 'DRIVER', cooperative_id: 'coop-a' };
  const repository = {
    findProfile: jest.fn(async () => ({ name: 'A' })),
    updateProfile: jest.fn(),
  };
  await profileCases.getOwnProfile({ repository })(actor);
  expect(repository.findProfile).toHaveBeenCalledWith('coop-a');
  await expect(profileCases.updateOwnProfile({ repository })({}, actor)).rejects.toMatchObject({
    code: 'FORBIDDEN',
  });
  expect(repository.updateProfile).not.toHaveBeenCalled();
});

test('HTTP expone la marca sin caché y conserva el contrato del tramo', async () => {
  const express = require('express');
  const createRouter = require('../../../src/modules/search/interfaces/search-router');
  const app = express();
  const p = ports();
  app.use('/api/v1/trips', createRouter({ tripBranding: getBranding(p) }));
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/v1/trips/${input.tripId}/branding?fromPosition=0&toPosition=1`;
    const response = await fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect((await response.json()).branding.name).toBe('A');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

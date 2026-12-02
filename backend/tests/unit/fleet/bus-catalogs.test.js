const { data, kind, id } = require('../../../src/modules/fleet/domain/bus-catalog');
const managementFactory = require('../../../src/modules/fleet/application/manage-bus-catalogs');
const createBus = require('../../../src/modules/fleet/application/create-bus.use-case');
const admin = { role: 'SYSTEM_ADMIN' };
const cooperative = { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop' };
test('normaliza nombres NFC y recorta sin confundir las clases de catálogo', () => {
  expect(data({ name: '  Carroceri\u0301a  ' })).toEqual({
    name: 'Carrocería',
    nameKey: 'carrocería',
  });
  expect(kind('brands')).toBe('BRAND');
  expect(kind('chassis-options')).toBe('CHASSIS');
});
test.each([
  {},
  null,
  [],
  { name: '' },
  { name: 'a'.repeat(101) },
  { name: 'a\n' },
  { name: 'a', cooperative_id: 'otro' },
  { name: 'x', status: 'INACTIVE' },
])('rechaza datos de creación inválidos %#', (input) => {
  // El espacio exterior sí se recorta; los controles interiores se rechazan.
  if (input?.name === 'a\n') input = { name: 'a\nb' };
  expect(() => data(input)).toThrow();
});
test.each(['__proto__', 'colors', '', undefined])('rechaza catálogo desconocido %s', (value) =>
  expect(() => kind(value)).toThrow(),
);
test('identificadores y estado se validan sin permitir vaciado ni campos extra', () => {
  expect(id('00000000-0000-4000-8000-000000000001')).toBe('00000000-0000-4000-8000-000000000001');
  expect(() => id('no-id')).toThrow();
  expect(data({ status: 'INACTIVE' }, true)).toEqual({ status: 'INACTIVE' });
  expect(() => data({ status: 'invalid' }, true)).toThrow();
  expect(() => data({}, true)).toThrow();
});
test('lectura de cooperativa solo activa y administración completa, sin filtros desconocidos', async () => {
  const repository = { list: jest.fn().mockResolvedValue([]) };
  const management = managementFactory({ repository });
  await management.list('brands', {}, cooperative);
  expect(repository.list).toHaveBeenLastCalledWith('BRAND', true);
  await management.list('brands', {}, admin);
  expect(repository.list).toHaveBeenLastCalledWith('BRAND', false);
  await expect(
    management.list('brands', { status: 'INACTIVE' }, cooperative),
  ).rejects.toMatchObject({ code: 'BUS_CATALOG_INVALID' });
});
test.each(['CLERK', 'CUSTOMER', 'COOPERATIVE_ADMIN', undefined])(
  'solo Administración General modifica: %s',
  async (role) => {
    const repository = { create: jest.fn(), update: jest.fn() };
    const management = managementFactory({ repository });
    await expect(management.create('brands', { name: 'Marca' }, { role })).rejects.toMatchObject({
      code: 'BUS_CATALOG_FORBIDDEN',
    });
    await expect(
      management.update(
        'brands',
        '00000000-0000-4000-8000-000000000001',
        { status: 'INACTIVE' },
        { role },
      ),
    ).rejects.toMatchObject({ code: 'BUS_CATALOG_FORBIDDEN' });
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  },
);
test('alta rechaza selección obsoleta antes de preparar fotos o persistir', async () => {
  const { busRequest } = require('../../helpers/fleet-bus');
  const persist = jest.fn();
  const resolve = jest
    .fn()
    .mockRejectedValue(Object.assign(new Error(), { code: 'BUS_CATALOG_UNAVAILABLE' }));
  const useCase = createBus({
    catalog: { list: jest.fn() },
    persist,
    newId: jest.fn(),
    busCatalogRepository: { resolve },
  });
  const { data } = busRequest({ busGroupId: '00000000-0000-4000-8000-000000000001' });
  await expect(useCase({ data, photos: [] }, cooperative)).rejects.toMatchObject({
    code: 'BUS_CATALOG_UNAVAILABLE',
  });
  expect(persist).not.toHaveBeenCalled();
});
test.each([null, { role: 'CLERK' }, { role: 'CUSTOMER' }, { role: 'COOPERATIVE_ADMIN' }])(
  'rechaza lectura sin rol y tenant válidos %#',
  async (actor) => {
    const repository = { list: jest.fn() };
    await expect(managementFactory({ repository }).list('brands', {}, actor)).rejects.toMatchObject(
      { code: 'BUS_CATALOG_FORBIDDEN' },
    );
    expect(repository.list).not.toHaveBeenCalled();
  },
);
test('cooperativa solo consulta activos y no puede crear ni editar', async () => {
  const repository = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    update: jest.fn(),
  };
  const service = managementFactory({ repository });
  await service.list('brands', {}, cooperative);
  expect(repository.list).toHaveBeenCalledWith('BRAND', true);
  await expect(service.create('brands', { name: 'QA' }, cooperative)).rejects.toMatchObject({
    code: 'BUS_CATALOG_FORBIDDEN',
  });
  await expect(
    service.update(
      'brands',
      '00000000-0000-4000-8000-000000000001',
      { status: 'INACTIVE' },
      cooperative,
    ),
  ).rejects.toMatchObject({ code: 'BUS_CATALOG_FORBIDDEN' });
  expect(repository.create).not.toHaveBeenCalled();
  expect(repository.update).not.toHaveBeenCalled();
});

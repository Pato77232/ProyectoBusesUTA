const {
  prepareDemoFleet,
  customLayouts,
  catalogBindings,
  summarize,
} = require('../../../scripts/demo-fleet/plan');
const { loadDemoFleet } = require('../../../scripts/demo-fleet/load');
const { customSeatLayout } = require('../../../src/modules/fleet/domain/custom-seat-layout');
const { createBusRegistrationData } = require('../../../src/modules/fleet/domain/bus-registration');
const {
  createBaseSeatLayouts,
} = require('../../../src/modules/fleet/infrastructure/seat-layout-bases');
const {
  createBusSeatConfiguration,
} = require('../../../src/modules/fleet/domain/bus-seat-configuration');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
test('prepara dos unidades base por categoría y dos adicionales activables en el mismo grupo', () => {
  const data = prepareDemoFleet();
  expect(data.buses).toHaveLength(8);
  expect(summarize(data).groups.map((group) => group.total)).toEqual([4, 2, 2]);
  for (const group of data.groups)
    expect(
      data.buses.filter((bus) => bus.groupKey === group.key && bus.purpose === 'BASE'),
    ).toHaveLength(2);
  expect(summarize(data).writesDatabase).toBe(false);
});
test('plantillas cantonales y urbanas tienen asientos consecutivos y no contienen baño', () => {
  for (const definition of customLayouts()) {
    const { key, ...input } = definition;
    const layout = customSeatLayout(input, randomUUID(), 1);
    expect(layout.capacity).toBe(key === 'DEMO_C55_CANTONAL' ? 24 : 20);
    expect(
      layout.decks
        .flatMap((deck) => deck.elements)
        .some((element) => ['BATHROOM', 'MINIBAR'].includes(element.kind)),
    ).toBe(false);
  }
});
test('todos los datos producen configuraciones válidas de bus, incluyendo VIP en rutas largas', () => {
  const data = prepareDemoFleet();
  const bases = createBaseSeatLayouts();
  for (const bus of data.buses) {
    const group = data.groups.find((g) => g.key === bus.groupKey);
    const custom = customLayouts().find((l) => l.key === group.layoutKey);
    const layout = custom
      ? customSeatLayout({ name: custom.name, decks: custom.decks }, randomUUID(), 1)
      : bases.find((l) => l.id === group.layoutKey);
    const input = createBusRegistrationData({
      plate: bus.plate,
      vin: bus.vin,
      unitNumber: bus.unitNumber,
      bodyworkBrand: data.bodyworkBrand,
      color: bus.color,
      busGroupId: randomUUID(),
      seatLayoutId: layout.id,
      seatLayoutVersion: layout.version,
      ...(group.category === 'LONG_ROUTE' && { vipSeatKeys: ['deck-1-1-0', 'deck-1-1-1'] }),
    });
    const config = createBusSeatConfiguration(input, layout);
    expect(config.capacity).toBe(layout.capacity);
    expect(config.seats.filter((s) => s.category === 'VIP')).toHaveLength(
      group.category === 'LONG_ROUTE' ? 2 : 0,
    );
  }
});
test.each([
  'duplicatePlate',
  'duplicateVin',
  'duplicateUnit',
  'missingBus',
  'wrongCategory',
  'onlyTwoLong',
  'foreignGroup',
  'tenantField',
  'wrongPurpose',
  'unknownLayout',
])('rechaza paquete inválido %s antes de conectarse', (mutation) => {
  const data = prepareDemoFleet();
  if (mutation === 'duplicatePlate') data.buses[1].plate = data.buses[0].plate;
  if (mutation === 'duplicateVin') data.buses[1].vin = data.buses[0].vin;
  if (mutation === 'duplicateUnit') data.buses[1].unitNumber = data.buses[0].unitNumber;
  if (mutation === 'missingBus') data.buses.pop();
  if (mutation === 'wrongCategory') data.groups[1].category = 'LONG_ROUTE';
  if (mutation === 'onlyTwoLong') data.groups[0].extraCount = 0;
  if (mutation === 'foreignGroup') data.buses[0].groupKey = 'otro';
  if (mutation === 'tenantField') data.buses[0].cooperative_id = randomUUID();
  if (mutation === 'wrongPurpose') data.purpose = 'PRODUCTION';
  if (mutation === 'unknownLayout') data.groups[0].layoutKey = 'DESCONOCIDO';
  expect(() => prepareDemoFleet(data)).toThrow();
});
function catalogs() {
  const data = prepareDemoFleet();
  return {
    brands: [{ id: randomUUID(), name: data.bodyworkBrand, status: 'ACTIVE' }],
    chassis: data.groups.map((group) => ({
      id: randomUUID(),
      name: group.chassisOption,
      status: 'ACTIVE',
    })),
  };
}
test('vincula opciones activas por nombre exacto sin inventar UUID para C-15', () => {
  const values = catalogs();
  const bindings = catalogBindings(prepareDemoFleet(), values);
  expect(Object.values(bindings)).toEqual(values.chassis.map((option) => option.id));
});
test.each(['missing', 'inactive', 'duplicate'])(
  'catálogos requeridos %s se rechazan',
  (mutation) => {
    const values = catalogs();
    if (mutation === 'missing') values.chassis.pop();
    if (mutation === 'inactive') values.brands[0].status = 'INACTIVE';
    if (mutation === 'duplicate') values.chassis.push({ ...values.chassis[0] });
    expect(() => catalogBindings(prepareDemoFleet(), values)).toThrow();
  },
);
test('sin permiso explícito no realiza ninguna petición', async () => {
  const client = { request: jest.fn() };
  await expect(loadDemoFleet({ client, catalogMode: 'legacy' })).rejects.toMatchObject({
    code: 'DEMO_FLEET_PERMISSION_REQUIRED',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect(client.request).not.toHaveBeenCalled();
});
test('rechaza sesión de otro tenant antes de escribir', async () => {
  const client = {
    request: jest.fn().mockResolvedValue({
      user: { id: randomUUID(), role: 'COOPERATIVE_ADMIN', cooperative_id: randomUUID() },
    }),
  };
  await expect(
    loadDemoFleet({
      client,
      catalogMode: 'legacy',
      permit: { demoOnly: true, expectedCooperativeId: randomUUID() },
    }),
  ).rejects.toMatchObject({ code: 'DEMO_FLEET_ACTOR_CHANGED' });
  expect(client.request).toHaveBeenCalledTimes(1);
});
test('CLI solo prepara y no acepta órdenes de carga ni credenciales', () => {
  const script = path.join(__dirname, '../../../scripts/prepare-demo-fleet.js');
  for (const arg of [undefined, '--plan']) {
    const result = spawnSync(process.execPath, [script, ...(arg ? [arg] : [])], {
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).totalBuses).toBe(8);
  }
  for (const arg of ['--apply', '--database-url=secret']) {
    const result = spawnSync(process.execPath, [script, arg], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain('secret');
  }
});
test('el estado de escritura parcial se informa sin presentar una carga completa', async () => {
  const id = randomUUID();
  const client = {
    request: jest.fn(async (path) =>
      path === '/api/v1/auth/me'
        ? { user: { id, role: 'COOPERATIVE_ADMIN', cooperative_id: id } }
        : Promise.reject(Object.assign(new Error(), { code: 'NETWORK_ERROR' })),
    ),
  };
  await expect(
    loadDemoFleet({
      client,
      permit: { demoOnly: true, expectedCooperativeId: id },
      catalogMode: 'required',
    }),
  ).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect(
    client.request.mock.calls.every(([, options]) => !options || options.method !== 'POST'),
  ).toBe(true);
});

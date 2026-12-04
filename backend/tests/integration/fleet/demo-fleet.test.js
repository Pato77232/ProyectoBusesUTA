const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const Client = require('../../helpers/demo-fleet-client');
const { prepareDemoFleet } = require('../../../scripts/demo-fleet/plan');
const { loadDemoFleet, verifyDemoFleet } = require('../../../scripts/demo-fleet/load');
const PASSWORD = 'QA C55 exclusivamente ficticia 2026';
let mode = process.env.C55_CATALOG_MODE;
let pool, server, root, origin, hash, owners, client, permit, signals;
beforeAll(async () => {
  runMigration();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'c55-photos-'));
  hash = await (await createHasher()).hash(PASSWORD);
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  signals = new Map(['SIGINT', 'SIGTERM'].map((signal) => [signal, process.listeners(signal)]));
  const running = await start({
    NODE_ENV: 'test',
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'test-only-c55-secret-123456789012345678901',
    PORT: String(port),
    BUS_PHOTO_STORAGE_DIR: root,
  });
  pool = running.pool;
  if (mode === undefined)
    mode = (await pool.query("SELECT to_regclass('bus_catalog_entries') IS NOT NULL AS available"))
      .rows[0].available
      ? 'required'
      : 'legacy';
  server = running.server;
  origin = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE cooperatives,users CASCADE');
  await fs.rm(root, { recursive: true, force: true });
  await fs.mkdir(root);
  if (mode === 'required') await pool.query('TRUNCATE bus_catalog_entries CASCADE');
  owners = (
    await pool.query(
      "INSERT INTO cooperatives(name,ruc) VALUES('DEMO C55 QA A','9711111111111'),('DEMO C55 QA B','9722222222222') RETURNING id",
    )
  ).rows;
  for (let index = 0; index < owners.length; index++)
    await pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,'COOPERATIVE_ADMIN',$3)",
      [`c55-${index}@qa.invalid`, hash, owners[index].id],
    );
  if (mode === 'required') {
    await pool.query(
      "INSERT INTO users(email,password_hash,role) VALUES('c55-system@qa.invalid',$1,'SYSTEM_ADMIN')",
      [hash],
    );
    const system = new Client(origin);
    await system.login('c55-system@qa.invalid', PASSWORD);
    const data = prepareDemoFleet();
    await system.request('/api/v1/bus-catalogs/brands', {
      method: 'POST',
      data: { name: data.bodyworkBrand },
    });
    for (const group of data.groups)
      await system.request('/api/v1/bus-catalogs/chassis-options', {
        method: 'POST',
        data: { name: group.chassisOption },
      });
  }
  client = new Client(origin);
  await client.login('c55-0@qa.invalid', PASSWORD);
  permit = { demoOnly: true, expectedCooperativeId: owners[0].id };
});
afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
  if (root) await fs.rm(root, { recursive: true, force: true });
  if (signals)
    for (const [signal, previous] of signals)
      for (const listener of process.listeners(signal))
        if (!previous.includes(listener)) process.removeListener(signal, listener);
});
const load = (extra) => loadDemoFleet({ client, permit, catalogMode: mode, ...extra });
async function counts() {
  return (
    await pool.query(
      'SELECT (SELECT count(*)::int FROM buses) buses,(SELECT count(*)::int FROM bus_photos) photos,(SELECT count(*)::int FROM bus_seats) seats,(SELECT count(*)::int FROM bus_groups) groups,(SELECT count(*)::int FROM seat_layouts) layouts',
    )
  ).rows[0];
}
test('carga ocho unidades activas 4/2/2 con asientos, imagen y VIP; repetir no duplica ni modifica', async () => {
  const result = await load();
  expect(result.groups.map((group) => group.activeDemoBuses)).toEqual([4, 2, 2]);
  expect(result.created).toEqual({ layouts: 2, groups: 3, buses: 8 });
  expect(await counts()).toEqual({ buses: 8, photos: 8, seats: 272, groups: 3, layouts: 2 });
  const before = (await pool.query('SELECT row_to_json(b) row FROM buses b ORDER BY id')).rows;
  expect(
    (await pool.query("SELECT count(*)::int n FROM bus_seats WHERE category='VIP'")).rows[0].n,
  ).toBe(8);
  const second = await load();
  expect(second.created).toEqual({ layouts: 0, groups: 0, buses: 0 });
  expect((await pool.query('SELECT row_to_json(b) row FROM buses b ORDER BY id')).rows).toEqual(
    before,
  );
  const other = new Client(origin);
  await other.login('c55-1@qa.invalid', PASSWORD);
  expect((await other.request('/api/v1/buses')).buses).toEqual([]);
  await expect(verifyDemoFleet({ client: other, permit })).rejects.toMatchObject({
    code: 'DEMO_FLEET_ACTOR_CHANGED',
  });
});
test('colisión en grupo o identificador demo se rechaza antes de crear buses', async () => {
  const data = prepareDemoFleet();
  await client.request('/api/v1/bus-groups', {
    method: 'POST',
    data: { name: data.groups[0].name, category: 'CANTONAL' },
  });
  await expect(load()).rejects.toMatchObject({
    code: 'DEMO_FLEET_CONFLICT',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect(await counts()).toEqual({ buses: 0, photos: 0, seats: 0, groups: 1, layouts: 0 });
});
test('una unidad inactiva no se reactiva ni se considera lista para la demostración', async () => {
  const result = await load();
  await client.request('/api/v1/buses/' + result.groups[0].busIds[0] + '/status', {
    method: 'PATCH',
    data: { status: 'INACTIVE' },
  });
  await expect(load()).rejects.toMatchObject({
    code: 'DEMO_FLEET_CONFLICT',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect(await counts()).toEqual({ buses: 8, photos: 8, seats: 272, groups: 3, layouts: 2 });
});
test('interrupción tras un alta conserva su evidencia y permite reanudar sin duplicados', async () => {
  let posts = 0;
  const flaky = {
    request: async (path, options) => {
      if (path === '/api/v1/buses' && options?.method === 'POST' && ++posts === 2)
        throw Object.assign(new Error(), { code: 'QA_INTERRUPTED' });
      return client.request(path, options);
    },
  };
  await expect(load({ client: flaky })).rejects.toMatchObject({
    code: 'QA_INTERRUPTED',
    confirmedChanges: { layouts: 2, groups: 1, buses: 1 },
  });
  const result = await load();
  expect(result.created.buses).toBe(7);
  expect((await counts()).buses).toBe(8);
});
test('cambio de cuenta durante la preparación impide la primera escritura', async () => {
  let checked = 0;
  const switched = {
    request: async (path, options) => {
      if (path === '/api/v1/auth/me' && ++checked > 1)
        return {
          user: { id: randomUUID(), role: 'COOPERATIVE_ADMIN', cooperative_id: owners[0].id },
        };
      return client.request(path, options);
    },
  };
  await expect(load({ client: switched })).rejects.toMatchObject({
    code: 'DEMO_FLEET_ACTOR_CHANGED',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect((await counts()).buses).toBe(0);
});
test('las cuatro unidades del grupo permiten publicar una hoja real con cuatro servicios', async () => {
  const fleet = await load();
  const group = fleet.groups[0];
  const date = '2099-12-01';
  const frequencies = [];
  const busGroupId = (await client.request('/api/v1/bus-groups')).busGroups.find(
    (row) => row.name === group.name,
  ).id;
  for (let index = 0; index < 4; index++) {
    const { frequency } = await client.request('/api/v1/frequencies', {
      method: 'POST',
      data: {
        origin: 'Ambato',
        destination: 'Quito',
        departure_time: `${String(7 + index).padStart(2, '0')}:00`,
        ant_resolution_number: 'ANT-FICTICIA-C55-' + index,
        stops: [],
        segment_prices: [4.5],
        bus_group_id: busGroupId,
      },
    });
    frequencies.push(frequency);
  }
  const { routeSheet } = await client.request('/api/v1/route-sheets', {
    method: 'POST',
    data: {
      busGroupId,
      routeDate: date,
      notes: 'Ensayo ficticio C55, no constituye un servicio real.',
    },
  });
  const services = frequencies.map((frequency, index) => ({
    id: randomUUID(),
    frequencyId: frequency.id,
    departureAt: `${date}T${String(7 + index).padStart(2, '0')}:00:00-05:00`,
  }));
  await client.request(`/api/v1/route-sheets/${routeSheet.id}/programming`, {
    method: 'PUT',
    data: {
      expectedRevision: 0,
      programming: {
        cycleStartDate: date,
        cycleLengthDays: 1,
        requiredServices: services,
        agendas: group.busIds.map((busId, index) => {
          const service = services[index];
          const arrivalAt = `${date}T${String(9 + index).padStart(2, '0')}:00:00-05:00`;
          return {
            busId,
            initialAvailability: { availableAt: `${date}T00:00:00-05:00`, locationKey: 'Ambato' },
            blocks: [],
            activities: [
              {
                id: randomUUID(),
                kind: 'SERVICE',
                frequencyId: service.frequencyId,
                requiredServiceId: service.id,
                departureAt: service.departureAt,
                arrivalAt,
                preparationMinutes: 15,
                points: [
                  { position: 0, departureAt: service.departureAt },
                  { position: 1, arrivalAt },
                ],
              },
              {
                id: randomUUID(),
                kind: 'TRANSFER',
                originKey: 'Quito',
                destinationKey: 'Ambato',
                departureAt: `${date}T${String(9 + index).padStart(2, '0')}:30:00-05:00`,
                arrivalAt: `${date}T${String(11 + index).padStart(2, '0')}:30:00-05:00`,
                preparationMinutes: 15,
              },
            ],
          };
        }),
      },
    },
  });
  await client.request(`/api/v1/route-sheets/${routeSheet.id}/tariff`, {
    method: 'PUT',
    data: {
      expectedRevision: 0,
      policy: {
        vipSurchargeBps: 2500,
        minorDiscountBps: 5000,
        seniorDiscountBps: 5000,
        disabilityDiscountBps: 5000,
      },
      frequencies: frequencies.map((frequency) => ({
        frequencyId: frequency.id,
        prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
      })),
    },
  });
  const published = await client.request(`/api/v1/route-sheets/${routeSheet.id}/publish`, {
    method: 'POST',
    data: { expectedRevision: 1, expectedProgrammingRevision: 1 },
  });
  expect(published.routeSheet.status).toBe('PUBLISHED');
  expect(
    (
      await pool.query(
        'SELECT count(DISTINCT bus_id)::int n FROM route_sheet_trips WHERE route_sheet_id=$1',
        [routeSheet.id],
      )
    ).rows[0].n,
  ).toBe(4);
});

test('colisión con un VIN o color distinto conserva íntegra la flota existente', async () => {
  await load();
  const before = (await pool.query('SELECT row_to_json(b) row FROM buses b ORDER BY id')).rows;
  const manifest = prepareDemoFleet();
  manifest.buses[0].vin = 'DEMO0550000000099';
  await expect(load({ manifest })).rejects.toMatchObject({
    code: 'DEMO_FLEET_CONFLICT',
    confirmedChanges: { layouts: 0, groups: 0, buses: 0 },
  });
  expect((await pool.query('SELECT row_to_json(b) row FROM buses b ORDER BY id')).rows).toEqual(
    before,
  );
});

test('respuesta perdida tras confirmar un bus permite reanudar leyendo el inventario real', async () => {
  let interrupted = false;
  const uncertain = {
    request: async (path, options) => {
      const response = await client.request(path, options);
      if (!interrupted && path === '/api/v1/buses' && options?.method === 'POST') {
        interrupted = true;
        throw Object.assign(new Error(), { code: 'NETWORK_ERROR' });
      }
      return response;
    },
  };
  await expect(load({ client: uncertain })).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
    confirmedChanges: { layouts: 2, groups: 1, buses: 0 },
  });
  expect((await counts()).buses).toBe(1);
  const result = await load();
  expect(result.created.buses).toBe(7);
  expect((await counts()).photos).toBe(8);
});
test('la verificación de una carga incompleta es de solo lectura y no declara éxito', async () => {
  await expect(verifyDemoFleet({ client, permit })).rejects.toMatchObject({
    code: 'DEMO_FLEET_CONFLICT',
  });
  expect(await counts()).toEqual({ buses: 0, photos: 0, seats: 0, groups: 0, layouts: 0 });
});

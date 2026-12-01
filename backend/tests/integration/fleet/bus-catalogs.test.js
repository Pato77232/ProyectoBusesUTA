const { setTimeout } = require('node:timers');
const { randomUUID } = require('node:crypto');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const {
  PgBusCatalogRepository,
} = require('../../../src/modules/fleet/infrastructure/pg-bus-catalog.repository');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const manage = require('../../../src/modules/fleet/application/manage-bus-catalogs');
const { createAuthModule } = require('../../../src/modules/auth');
const { createFleetModule } = require('../../../src/modules/fleet');
const createApp = require('../../../src/app');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
let pool, fixtures, repository, management, server, origin, passwordHash;
const admin = { role: 'SYSTEM_ADMIN' };
const password = 'QA catalogos ficticia 2026';
beforeAll(async () => {
  runMigration();
  pool = testPool();
  repository = new PgBusCatalogRepository(pool);
  management = manage({ repository });
  passwordHash = await (await createHasher()).hash(password);
});
beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE cooperatives,users CASCADE');
  await pool.query('TRUNCATE bus_catalog_entries CASCADE');
  fixtures = await fleetFixtures(pool, { catalogs: true });
});
afterEach(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    server = null;
  }
});
afterAll(async () => {
  if (pool) await pool.end();
});
test('crea, edita y desactiva ambas clases; unicidad normalizada incluso inactiva', async () => {
  for (const kind of ['brands', 'chassis-options']) {
    const entry = await management.create(kind, { name: ' Opción QA ' }, admin);
    expect(entry).toMatchObject({ name: 'Opción QA', status: 'ACTIVE' });
    await expect(management.create(kind, { name: 'opción qa' }, admin)).rejects.toMatchObject({
      code: 'BUS_CATALOG_CONFLICT',
    });
    await management.update(kind, entry.id, { name: 'Otra QA', status: 'INACTIVE' }, admin);
    expect(
      await management.list(
        kind,
        {},
        { role: 'COOPERATIVE_ADMIN', cooperative_id: fixtures.first.cooperativeId },
      ),
    ).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: entry.id })]));
    expect(await management.list(kind, {}, admin)).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: entry.id, status: 'INACTIVE' })]),
    );
    await expect(management.create(kind, { name: 'otra qa' }, admin)).rejects.toMatchObject({
      code: 'BUS_CATALOG_CONFLICT',
    });
    await expect(
      management.update(kind, entry.id, { status: 'ACTIVE' }, admin),
    ).resolves.toMatchObject({ status: 'ACTIVE' });
  }
});
test('congela marca y chasis; desactivar o renombrar conserva buses y bloquea otra alta', async () => {
  const buses = new PgBusRepository(pool);
  const request = busRequest({ ...fixtures.first });
  const bus = await buses.create(request);
  const brand = (await repository.list('BRAND', true))[0];
  await management.update('brands', brand.id, { name: 'Marca editada', status: 'INACTIVE' }, admin);
  await management.update(
    'chassis-options',
    fixtures.first.chassisOptionId,
    { name: 'Modelo editado', status: 'INACTIVE' },
    admin,
  );
  const historical = await buses.findAdminDetails(bus.id, fixtures.first.cooperativeId);
  expect(historical).toMatchObject({
    bodyworkBrand: 'Marca de prueba',
    chassisOption: 'Modelo de prueba',
    vin: 'VIN0013',
  });
  expect(await buses.findAdminDetails(bus.id, fixtures.second.cooperativeId)).toBeNull();
  await expect(
    buses.create(
      busRequest({ ...fixtures.first, data: { plate: 'XYZ-1234', vin: 'OTRO', unitNumber: 2 } }),
    ),
  ).rejects.toMatchObject({ code: 'BUS_CATALOG_UNAVAILABLE' });
  expect((await pool.query('SELECT id FROM buses')).rows).toHaveLength(1);
});
test('no acepta ID de marca como chasis ni ID inexistente; revierte sin asientos ni fotos', async () => {
  const buses = new PgBusRepository(pool);
  const brand = (await repository.list('BRAND', true))[0];
  for (const chassisOptionId of [brand.id, randomUUID()])
    await expect(
      buses.create(busRequest({ ...fixtures.first, data: { chassisOptionId } })),
    ).rejects.toMatchObject({ code: 'BUS_CATALOG_UNAVAILABLE' });
  expect((await pool.query('SELECT id FROM buses')).rows).toHaveLength(0);
  expect((await pool.query('SELECT id FROM bus_seats')).rows).toHaveLength(0);
});
async function setupHttp() {
  for (const role of ['SYSTEM_ADMIN', 'COOPERATIVE_ADMIN', 'CLERK', 'CUSTOMER'])
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [
        role.toLowerCase() + '@catalog.invalid',
        passwordHash,
        role,
        ['COOPERATIVE_ADMIN', 'CLERK'].includes(role) ? fixtures.first.cooperativeId : null,
      ],
    );
  const auth = await createAuthModule({
    pool,
    env: { NODE_ENV: 'test', JWT_SECRET: 'catalog-qa-only-secret-12345678901234567890' },
  });
  const fleet = createFleetModule({ pool, auth, env: { NODE_ENV: 'test' } });
  const app = createApp({ pool, auth, fleet });
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
}
function browser() {
  const cookies = new Map();
  let csrf;
  const request = async (path, options = {}) => {
    const response = await fetch(origin + path, {
      ...options,
      headers: {
        cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        ...options.headers,
      },
    });
    for (const line of response.headers.getSetCookie()) {
      const [key, value] = line.split(';')[0].split('=');
      cookies.set(key, value);
    }
    return response;
  };
  return {
    request,
    async login(role) {
      csrf = (await (await request('/api/v1/auth/csrf')).json()).csrfToken;
      expect(
        (
          await request('/api/v1/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: role.toLowerCase() + '@catalog.invalid', password }),
          })
        ).status,
      ).toBe(200);
      csrf = (await (await request('/api/v1/auth/csrf')).json()).csrfToken;
    },
  };
}
test('HTTP real exige sesión, rol y CSRF; la cooperativa solo lee activos', async () => {
  await setupHttp();
  const root = '/api/v1/bus-catalogs/brands';
  expect((await browser().request(root)).status).toBe(401);
  for (const role of ['CLERK', 'CUSTOMER']) {
    const user = browser();
    await user.login(role);
    expect((await user.request(root)).status).toBe(403);
  }
  const system = browser();
  await system.login('SYSTEM_ADMIN');
  expect(
    (
      await system.request(root, {
        method: 'POST',
        headers: { 'X-CSRF-Token': 'invalid' },
        body: JSON.stringify({ name: 'HTTP QA' }),
      })
    ).status,
  ).toBe(403);
  const response = await system.request(root, {
    method: 'POST',
    body: JSON.stringify({ name: 'HTTP QA' }),
  });
  expect(response.status).toBe(201);
  const { entry } = await response.json();
  expect(
    (
      await system.request(root + '/' + entry.id, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'INACTIVE' }),
      })
    ).status,
  ).toBe(200);
  const coop = browser();
  await coop.login('COOPERATIVE_ADMIN');
  expect(
    (await coop.request(root, { method: 'POST', body: JSON.stringify({ name: 'Prohibido' }) }))
      .status,
  ).toBe(403);
  const list = await coop.request(root);
  expect(list.headers.get('cache-control')).toBe('private, no-store');
  expect((await list.json()).entries.some((row) => row.id === entry.id)).toBe(false);
  expect((await system.request(root + '?status=ACTIVE')).status).toBe(400);
});

test('una desactivación confirmada mientras el alta espera bloquea la asignación', async () => {
  const buses = new PgBusRepository(pool);
  const request = busRequest({ ...fixtures.first });
  const client = await pool.connect();
  await client.query('BEGIN');
  await client.query("UPDATE bus_catalog_entries SET status='INACTIVE' WHERE id=$1", [
    fixtures.first.chassisOptionId,
  ]);
  let registration;
  try {
    registration = buses.create(request).then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
    let waiting = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const { rows } = await pool.query(
        "SELECT count(*)::int n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'",
      );
      if (rows[0].n) {
        waiting = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(waiting).toBe(true);
    await client.query('COMMIT');
    expect((await registration).error).toMatchObject({ code: 'BUS_CATALOG_UNAVAILABLE' });
    expect((await pool.query('SELECT id FROM buses WHERE id=$1', [request.id])).rows).toHaveLength(
      0,
    );
  } finally {
    await client.query('ROLLBACK');
    client.release();
    if (registration) await registration;
  }
});

// FLEET-11 (CRF-000001): estado activo o inactivo de los buses con sesión y PostgreSQL reales.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { start } = require('../../../src/server');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { runMigration } = require('../../helpers/database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');

const PASSWORD = 'contraseña ficticia estado de buses';
let root, pool, server, url, hash, fixtures, signals;

class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }
  async request(endpoint, options = {}) {
    const response = await fetch(url + endpoint, {
      ...options,
      headers: {
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        'X-CSRF-Token': this.csrf,
        ...options.headers,
      },
    });
    for (const value of response.headers.getSetCookie()) {
      const [name, ...rest] = value.split(';')[0].split('=');
      this.cookies.set(name, rest.join('='));
    }
    return response;
  }
  async token() {
    this.csrf = (await (await this.request('/api/v1/auth/csrf')).json()).csrfToken;
  }
  async signIn(role = 'COOPERATIVE_ADMIN') {
    await this.token();
    const response = await this.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `${role.toLowerCase()}@example.ec`, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    await this.token();
    return this;
  }
  setStatus(busId, body) {
    return this.request(`/api/v1/buses/${busId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  }
}

async function createBus(tenant, data = {}) {
  const request = busRequest({ ...tenant, data });
  return new PgBusRepository(pool).create(request);
}

beforeAll(async () => {
  runMigration();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'fleet-status-test-'));
  hash = await (await createHasher()).hash(PASSWORD);
  signals = new Map(['SIGINT', 'SIGTERM'].map((signal) => [signal, process.listeners(signal)]));
  const listener = http.createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const running = await start({
    NODE_ENV: 'test',
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'test-only-fleet-status-secret-12345678901234',
    PORT: String(port),
    BUS_PHOTO_STORAGE_DIR: root,
  });
  pool = running.pool;
  server = running.server;
  url = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  assertTestDatabase();
  await pool.query(
    'TRUNCATE auth_sessions, users, bus_photos, bus_seats, buses, bus_groups, cooperatives CASCADE',
  );
  fixtures = await fleetFixtures(pool);
  for (const role of ['COOPERATIVE_ADMIN', 'CLERK']) {
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [`${role.toLowerCase()}@example.ec`, hash, role, fixtures.first.cooperativeId],
    );
  }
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

test('un bus nuevo queda activo y la base rechaza estados desconocidos', async () => {
  const bus = await createBus(fixtures.first);
  const { rows } = await pool.query('SELECT status FROM buses WHERE id = $1', [bus.id]);
  expect(rows[0].status).toBe('ACTIVE');
  await expect(
    pool.query("UPDATE buses SET status = 'RETIRED' WHERE id = $1", [bus.id]),
  ).rejects.toMatchObject({ code: '23514', constraint: 'buses_status_check' });
});

test('el administrador inactiva y reactiva un bus, y la flota muestra el estado', async () => {
  const bus = await createBus(fixtures.first);
  const admin = await new Browser().signIn();

  const off = await admin.setStatus(bus.id, { status: 'INACTIVE' });
  expect(off.status).toBe(200);
  expect(await off.json()).toEqual({ bus: { id: bus.id, status: 'INACTIVE' } });

  const list = await (await admin.request('/api/v1/buses')).json();
  expect(list.buses.map((b) => [b.id, b.status])).toEqual([[bus.id, 'INACTIVE']]);
  const detail = await (await admin.request(`/api/v1/buses/${bus.id}`)).json();
  expect(detail.bus.status).toBe('INACTIVE');

  const on = await admin.setStatus(bus.id, { status: 'ACTIVE' });
  expect(await on.json()).toEqual({ bus: { id: bus.id, status: 'ACTIVE' } });
});

test('repetir el mismo estado es idempotente y no cambia updated_at', async () => {
  const bus = await createBus(fixtures.first);
  const admin = await new Browser().signIn();
  await admin.setStatus(bus.id, { status: 'INACTIVE' });
  const before = (await pool.query('SELECT updated_at FROM buses WHERE id = $1', [bus.id])).rows[0];

  const again = await admin.setStatus(bus.id, { status: 'INACTIVE' });

  expect(again.status).toBe(200);
  const after = (await pool.query('SELECT updated_at FROM buses WHERE id = $1', [bus.id])).rows[0];
  expect(after.updated_at).toEqual(before.updated_at);
});

test('inactivar conserva el bus, sus asientos y sus fotografías', async () => {
  const bus = await createBus(fixtures.first);
  const count = async (table) =>
    (await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE bus_id = $1`, [bus.id]))
      .rows[0].n;
  const seats = await count('bus_seats');
  const photos = await count('bus_photos');
  const admin = await new Browser().signIn();

  await admin.setStatus(bus.id, { status: 'INACTIVE' });

  expect((await pool.query('SELECT id FROM buses WHERE id = $1', [bus.id])).rows).toHaveLength(1);
  expect(await count('bus_seats')).toBe(seats);
  expect(await count('bus_photos')).toBe(photos);
});

test('un bus de otra cooperativa, inexistente o malformado responde 404 sin cambiarlo', async () => {
  const foreign = await createBus(fixtures.second, {
    plate: 'TBM-0099',
    vin: 'VIN0099',
  });
  const admin = await new Browser().signIn();

  for (const busId of [foreign.id, randomUUID(), 'no-es-uuid']) {
    const response = await admin.setStatus(busId, { status: 'INACTIVE' });
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe('BUS_NOT_FOUND');
  }
  const { rows } = await pool.query('SELECT status FROM buses WHERE id = $1', [foreign.id]);
  expect(rows[0].status).toBe('ACTIVE');
});

test.each([
  ['estado desconocido', { status: 'RETIRED' }],
  ['campo adicional', { status: 'INACTIVE', cooperativeId: randomUUID() }],
  ['cuerpo vacío', {}],
  ['JSON malformado', '{"status":'],
])('rechaza %s con 400', async (label, body) => {
  const bus = await createBus(fixtures.first);
  const admin = await new Browser().signIn();

  const response = await admin.setStatus(bus.id, body);

  expect(response.status).toBe(400);
  const { rows } = await pool.query('SELECT status FROM buses WHERE id = $1', [bus.id]);
  expect(rows[0].status).toBe('ACTIVE');
});

test('sin sesión, con otro rol o sin CSRF no se cambia el estado', async () => {
  const bus = await createBus(fixtures.first);

  const anonymous = new Browser();
  await anonymous.token();
  expect((await anonymous.setStatus(bus.id, { status: 'INACTIVE' })).status).toBe(401);

  const clerk = await new Browser().signIn('CLERK');
  expect((await clerk.setStatus(bus.id, { status: 'INACTIVE' })).status).toBe(403);

  const admin = await new Browser().signIn();
  admin.csrf = '';
  expect((await admin.setStatus(bus.id, { status: 'INACTIVE' })).status).toBe(403);

  const { rows } = await pool.query('SELECT status FROM buses WHERE id = $1', [bus.id]);
  expect(rows[0].status).toBe('ACTIVE');
});

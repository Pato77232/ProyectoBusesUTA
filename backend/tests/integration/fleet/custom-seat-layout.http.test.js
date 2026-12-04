const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { start } = require('../../../src/server');
const LocalBusPhotoStorage = require('../../../src/modules/fleet/infrastructure/local-bus-photo-storage');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { runMigration } = require('../../helpers/database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const { multipart, parts, image, sizedPng, contentType } = require('../../helpers/fleet-upload');

let root, pool, server, url, hash, fixtures, png, signals;
const PASSWORD = 'contraseña ficticia alta Fleet';
class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }
  headers() {
    return {
      cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '),
      'X-CSRF-Token': this.csrf,
    };
  }
  async request(endpoint, options = {}) {
    const response = await fetch(url + endpoint, {
      ...options,
      headers: { ...this.headers(), ...options.headers },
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
  async signIn(role = 'COOPERATIVE_ADMIN', email) {
    await this.token();
    const response = await this.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email || `${role.toLowerCase()}@example.ec`,
        password: PASSWORD,
      }),
    });
    expect(response.status).toBe(200);
    await this.token();
  }
  upload(data, photos = [parts({}, png)[1]]) {
    return this.request('/api/v1/buses', {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body: multipart([{ name: 'data', value: JSON.stringify(data) }, ...photos]),
    });
  }
}

beforeAll(async () => {
  runMigration();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'fleet-http-test-'));
  png = await image();
  hash = await (await createHasher()).hash(PASSWORD);
  signals = new Map(['SIGINT', 'SIGTERM'].map((signal) => [signal, process.listeners(signal)]));
  const listener = http.createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const running = await start({
    NODE_ENV: 'test',
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'test-only-fleet-http-secret-123456789012345',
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
  fixtures = await fleetFixtures(pool, { catalogs: true });
  await fs.rm(root, { recursive: true, force: true });
  await fs.mkdir(root);
  for (const role of ['COOPERATIVE_ADMIN', 'CLERK', 'CUSTOMER', 'SYSTEM_ADMIN']) {
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [
        `${role.toLowerCase()}@example.ec`,
        hash,
        role,
        ['COOPERATIVE_ADMIN', 'CLERK'].includes(role) ? fixtures.first.cooperativeId : null,
      ],
    );
  }
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  // CRF-000022: una plantilla residual hace que el down de 1794400000000 se niegue
  // en las suites posteriores que revierten migraciones (fallo dependiente del orden).
  if (pool) {
    assertTestDatabase();
    await pool.query(
      'TRUNCATE auth_sessions, users, bus_photos, bus_seats, buses, bus_groups, cooperatives CASCADE',
    );
    await pool.end();
  }
  if (root) await fs.rm(root, { recursive: true, force: true });
  if (signals)
    for (const [signal, previous] of signals)
      for (const listener of process.listeners(signal))
        if (!previous.includes(listener)) process.removeListener(signal, listener);
});
const data = () => busRequest(fixtures.first).data;
async function assertEmpty() {
  for (const table of ['buses', 'bus_seats', 'bus_photos'])
    expect((await pool.query(`SELECT id FROM ${table}`)).rows).toEqual([]);
  expect(await fs.readdir(root)).toEqual([]);
}

const endpoint = '/api/v1/seat-layouts';
const design = () => ({
  name: 'Diseño privado',
  decks: [
    {
      number: 1,
      rows: 2,
      columns: 5,
      elements: [
        {
          key: 's1',
          kind: 'SEAT',
          label: 1,
          category: 'NORMAL',
          row: 0,
          column: 0,
          rowSpan: 1,
          columnSpan: 1,
        },
        {
          key: 's2',
          kind: 'SEAT',
          label: 2,
          category: 'NORMAL',
          row: 1,
          column: 2,
          rowSpan: 1,
          columnSpan: 1,
        },
        { key: 'bath', kind: 'BATHROOM', row: 0, column: 3, rowSpan: 1, columnSpan: 2 },
      ],
    },
  ],
});
const send = (browser, path, method, data) =>
  browser.request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
async function create(browser) {
  const response = await send(browser, endpoint, 'POST', design());
  expect(response.status).toBe(201);
  return (await response.json()).seatLayout;
}
async function secondBrowser() {
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('second@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, fixtures.second.cooperativeId],
  );
  const browser = new Browser();
  await browser.signIn('COOPERATIVE_ADMIN', 'second@example.ec');
  return browser;
}
test('guarda varios diseños privados, recupera geometría y conserva bases', async () => {
  const browser = new Browser();
  await browser.signIn();
  const first = await create(browser);
  const second = await create(browser);
  expect(first.id).not.toBe(second.id);
  expect(first.capacity).toBe(2);
  const list = await (await browser.request(endpoint)).json();
  expect(list.seatLayouts.map((l) => l.id)).toEqual([
    'SINGLE_DECK_2_2',
    'DOUBLE_DECK_2_2',
    'DOUBLE_DECK_2_1',
    first.id,
    second.id,
  ]);
  expect((await (await browser.request(endpoint + '/' + first.id)).json()).seatLayout).toEqual(
    first,
  );
  const other = await secondBrowser();
  expect((await (await other.request(endpoint)).json()).seatLayouts).toHaveLength(3);
  expect((await other.request(endpoint + '/' + first.id)).status).toBe(404);
  expect(
    (await send(other, endpoint + '/' + first.id, 'PUT', { ...design(), expectedVersion: 1 }))
      .status,
  ).toBe(404);
});
test('versiona con concurrencia real y conserva snapshot de bus e identidades', async () => {
  const browser = new Browser();
  await browser.signIn();
  const first = await create(browser);
  const request = { ...data(), seatLayoutId: first.id, seatLayoutVersion: 1 };
  const registration = await browser.upload(request);
  expect(registration.status).toBe(201);
  const bus = (await registration.json()).bus;
  const before = (
    await pool.query('SELECT * FROM bus_seats WHERE bus_id=$1 ORDER BY label', [bus.id])
  ).rows;
  const outcomes = await Promise.all(
    [1, 2].map((n) =>
      send(browser, endpoint + '/' + first.id, 'PUT', {
        ...design(),
        name: 'Edición ' + n,
        expectedVersion: 1,
      }),
    ),
  );
  expect(outcomes.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(
    (
      await pool.query('SELECT seat_layout_version,seat_layout_snapshot FROM buses WHERE id=$1', [
        bus.id,
      ])
    ).rows[0],
  ).toEqual({ seat_layout_version: 1, seat_layout_snapshot: first });
  expect(
    (await pool.query('SELECT * FROM bus_seats WHERE bus_id=$1 ORDER BY label', [bus.id])).rows,
  ).toEqual(before);
  expect(
    (
      await pool.query(
        'SELECT version FROM seat_layout_versions WHERE layout_id=$1 ORDER BY version',
        [first.id],
      )
    ).rows,
  ).toEqual([{ version: 1 }, { version: 2 }]);
  const other = await secondBrowser();
  const foreign = await other.upload({
    ...request,
    busGroupId: fixtures.second.busGroupId,
    plate: 'TBM-9988',
    vin: 'OTHER',
  });
  expect(foreign.status).toBe(404);
});
test('sin sesión, rol incorrecto y CSRF inválido no escriben diseños', async () => {
  expect((await send(new Browser(), endpoint, 'POST', design())).status).toBe(401);
  const clerk = new Browser();
  await clerk.signIn('CLERK');
  expect((await send(clerk, endpoint, 'POST', design())).status).toBe(403);
  const admin = new Browser();
  await admin.signIn();
  admin.csrf = 'invalid';
  expect((await send(admin, endpoint, 'POST', design())).status).toBe(403);
  expect((await pool.query('SELECT * FROM seat_layouts')).rows).toEqual([]);
});
test('rechaza geometría inválida y cooperativa del body sin escrituras parciales', async () => {
  const admin = new Browser();
  await admin.signIn();
  const invalid = design();
  invalid.decks[0].elements[1].row = 0;
  for (const input of [invalid, { ...design(), cooperative_id: fixtures.second.cooperativeId }]) {
    const response = await send(admin, endpoint, 'POST', input);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('SEAT_LAYOUT_INVALID');
  }
  expect((await pool.query('SELECT * FROM seat_layouts')).rows).toEqual([]);
});

// C-09: leer el mapa de venta no concede permisos para consultar o escribir plantillas.
test('C-09 niega catálogo y diseño a CLERK y otros roles sin modificar versiones', async () => {
  const admin = new Browser();
  await admin.signIn();
  const created = await send(admin, endpoint, 'POST', design());
  expect(created.status).toBe(201);
  const layout = (await created.json()).seatLayout;
  const before = (await pool.query('SELECT * FROM seat_layout_versions ORDER BY layout_id,version'))
    .rows;
  for (const role of ['CLERK', 'CUSTOMER', 'SYSTEM_ADMIN']) {
    const browser = new Browser();
    await browser.signIn(role);
    expect((await browser.request(endpoint)).status).toBe(403);
    expect((await browser.request(endpoint + '/' + layout.id)).status).toBe(403);
    expect((await send(browser, endpoint, 'POST', design())).status).toBe(403);
    expect(
      (await send(browser, endpoint + '/' + layout.id, 'PUT', { ...design(), expectedVersion: 1 }))
        .status,
    ).toBe(403);
  }
  const anonymous = new Browser();
  expect((await anonymous.request(endpoint)).status).toBe(401);
  expect((await send(anonymous, endpoint, 'POST', design())).status).toBe(401);
  expect(
    (await send(anonymous, endpoint + '/' + layout.id, 'PUT', { ...design(), expectedVersion: 1 }))
      .status,
  ).toBe(401);
  expect(
    (await pool.query('SELECT * FROM seat_layout_versions ORDER BY layout_id,version')).rows,
  ).toEqual(before);
  expect((await pool.query('SELECT id FROM seat_layouts')).rows).toEqual([{ id: layout.id }]);
});

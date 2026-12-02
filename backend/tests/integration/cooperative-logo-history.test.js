// CRF-000066: reemplazar el logo conserva el anterior y se puede restituir, sin cruzar cooperativas.
const http = require('node:http');
const { Blob } = require('node:buffer');
const sharp = require('sharp');
const createApp = require('../../src/app');
const { createAuthModule } = require('../../src/modules/auth');
const { createTenantsModule } = require('../../src/modules/tenants');
const { createHasher } = require('../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../helpers/database');
const { rollbackBefore } = require('../helpers/migration-target');
const { assertTestDatabase } = require('../../scripts/test-database');

const PASSWORD = 'contraseña ficticia historial de logos';
const env = { JWT_SECRET: 'test-only-cooperative-logo-history-secret-123456' };
const FormData = globalThis.FormData;
const MIGRATION = '1794540000000-cooperative-previous-logos';
let pool;
let hash;
let server;
let url;
let own;
let other;

class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }

  keep(response) {
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0];
      const separator = first.indexOf('=');
      this.cookies.set(first.slice(0, separator), first.slice(separator + 1));
    }
    return response;
  }

  async request(path, { method = 'GET', json, form } = {}) {
    const headers = {
      cookie: [...this.cookies].map(([key, value]) => key + '=' + value).join('; '),
    };
    if (method !== 'GET') headers['X-CSRF-Token'] = this.csrf;
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    const body = json !== undefined ? JSON.stringify(json) : form;
    return this.keep(await fetch(url + path, { method, headers, body }));
  }

  async signIn(email) {
    this.csrf = (await (await this.request('/api/v1/auth/csrf')).json()).csrfToken;
    const response = await this.request('/api/v1/auth/login', {
      method: 'POST',
      json: { email, password: PASSWORD },
    });
    expect(response.status).toBe(200);
    this.csrf = (await (await this.request('/api/v1/auth/csrf')).json()).csrfToken;
    return this;
  }
}
const as = (email) => new Browser().signIn(email);

const png = (r) =>
  sharp({ create: { width: 40, height: 20, channels: 3, background: { r, g: 90, b: 160 } } })
    .png()
    .toBuffer();
function logoForm(bytes) {
  const form = new FormData();
  form.append('logo', new Blob([bytes], { type: 'image/png' }), 'logo.png');
  return form;
}
const upload = (browser, bytes) =>
  browser.request('/api/v1/cooperatives/me/logo', { method: 'PUT', form: logoForm(bytes) });
const download = async (browser, path) => {
  const response = await browser.request(path);
  return { status: response.status, bytes: Buffer.from(await response.arrayBuffer()) };
};
const CURRENT = '/api/v1/cooperatives/me/logo';
const PREVIOUS = '/api/v1/cooperatives/me/logo/previous';
const RESTORE = '/api/v1/cooperatives/me/logo/restore';

beforeAll(async () => {
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(PASSWORD);
});

beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE auth_sessions, users, cooperatives CASCADE');
  const insert = (name, ruc) =>
    pool
      .query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING *', [name, ruc])
      .then(({ rows }) => rows[0]);
  own = await insert('Cooperativa Ambato', '0011111111111');
  other = await insert('Cooperativa Quito', '1790011674001');
  const users = [
    ['admin@ambato.ec', 'COOPERATIVE_ADMIN', own.id],
    ['clerk@ambato.ec', 'CLERK', own.id],
    ['admin@quito.ec', 'COOPERATIVE_ADMIN', other.id],
  ];
  for (const [email, role, cooperativeId] of users)
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [email, hash, role, cooperativeId],
    );
  const auth = await createAuthModule({ pool, env });
  const tenants = createTenantsModule({ pool, auth });
  server = http.createServer(createApp({ auth, tenants, pool }));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  url = 'http://127.0.0.1:' + server.address().port;
});

afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

afterAll(async () => {
  if (pool) await pool.end();
});

test('el primer logo no deja anterior; reemplazarlo conserva el anterior', async () => {
  const admin = await as('admin@ambato.ec');
  const [first, second] = [await png(10), await png(200)];
  expect((await upload(admin, first)).status).toBe(200);
  expect((await download(admin, PREVIOUS)).status).toBe(404);

  const replaced = await upload(admin, second);
  expect(replaced.status).toBe(200);
  expect((await download(admin, CURRENT)).bytes.equals(second)).toBe(true);
  const previous = await download(admin, PREVIOUS);
  expect(previous.status).toBe(200);
  expect(previous.bytes.equals(first)).toBe(true);
});

test('restituir intercambia vigente y anterior, y se puede deshacer', async () => {
  const admin = await as('admin@ambato.ec');
  const [first, second] = [await png(10), await png(200)];
  await upload(admin, first);
  const before = (await (await upload(admin, second)).json()).profile.logoVersion;

  const restored = await admin.request(RESTORE, { method: 'POST' });
  expect(restored.status).toBe(200);
  expect(restored.headers.get('cache-control')).toBe('no-store');
  const { profile } = await restored.json();
  expect(profile.hasLogo).toBe(true);
  expect(profile.logoVersion).toBeGreaterThan(before);
  expect((await download(admin, CURRENT)).bytes.equals(first)).toBe(true);
  expect((await download(admin, PREVIOUS)).bytes.equals(second)).toBe(true);

  expect((await admin.request(RESTORE, { method: 'POST' })).status).toBe(200);
  expect((await download(admin, CURRENT)).bytes.equals(second)).toBe(true);
  expect((await download(admin, PREVIOUS)).bytes.equals(first)).toBe(true);
});

test('sin logo anterior la restitución responde 404 y no cambia nada', async () => {
  const admin = await as('admin@ambato.ec');
  const first = await png(10);
  await upload(admin, first);
  const response = await admin.request(RESTORE, { method: 'POST' });
  expect(response.status).toBe(404);
  expect((await response.json()).error.code).toBe('PREVIOUS_LOGO_NOT_FOUND');
  expect((await download(admin, CURRENT)).bytes.equals(first)).toBe(true);
});

test('aislamiento: otra cooperativa no ve ni restituye el logo anterior ajeno', async () => {
  const admin = await as('admin@ambato.ec');
  await upload(admin, await png(10));
  await upload(admin, await png(200));
  const quito = await as('admin@quito.ec');
  expect((await download(quito, PREVIOUS)).status).toBe(404);
  expect((await quito.request(RESTORE, { method: 'POST' })).status).toBe(404);
  const rows = await pool.query('SELECT cooperative_id FROM cooperative_previous_logos');
  expect(rows.rows).toEqual([{ cooperative_id: own.id }]);
});

test('el oficinista no restituye y sin CSRF no se cambia el logo', async () => {
  const admin = await as('admin@ambato.ec');
  const [first, second] = [await png(10), await png(200)];
  await upload(admin, first);
  await upload(admin, second);
  const clerk = await as('clerk@ambato.ec');
  expect((await clerk.request(RESTORE, { method: 'POST' })).status).toBe(403);
  expect((await download(clerk, PREVIOUS)).status).toBe(403);
  admin.csrf = 'manipulado';
  expect((await admin.request(RESTORE, { method: 'POST' })).status).toBe(403);
  expect((await download(admin, CURRENT)).bytes.equals(second)).toBe(true);
});

test('sin sesión responde 401', async () => {
  const visitor = new Browser();
  expect((await visitor.request(PREVIOUS)).status).toBe(401);
});

test('la migración se revierte sin tocar el logo vigente y se vuelve a aplicar', async () => {
  const admin = await as('admin@ambato.ec');
  const [first, second] = [await png(10), await png(200)];
  await upload(admin, first);
  await upload(admin, second);
  await rollbackBefore(pool, MIGRATION);
  runMigration('down');
  const table = async () =>
    (await pool.query("SELECT to_regclass('cooperative_previous_logos') AS name")).rows[0].name;
  expect(await table()).toBeNull();
  const current = await pool.query('SELECT bytes FROM cooperative_logos WHERE cooperative_id=$1', [
    own.id,
  ]);
  expect(current.rows[0].bytes.equals(second)).toBe(true);
  runMigration('up');
  expect(await table()).toBe('cooperative_previous_logos');
});

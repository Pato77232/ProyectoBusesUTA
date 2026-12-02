// CRF-000060: perfil e identidad visual de la cooperativa de la sesión.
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

const PASSWORD = 'contraseña ficticia perfil cooperativa';
const env = { JWT_SECRET: 'test-only-cooperative-profile-secret-1234567890' };
const FormData = globalThis.FormData;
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

async function png(width = 64, height = 32) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 0, g: 90, b: 160 } },
  })
    .png()
    .toBuffer();
}
function logoForm(bytes, name = 'logo.png', type = 'image/png') {
  const form = new FormData();
  form.append('logo', new Blob([bytes], { type }), name);
  return form;
}
const cooperativeRow = async (id) =>
  (await pool.query('SELECT * FROM cooperatives WHERE id=$1', [id])).rows[0];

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
      .query('INSERT INTO cooperatives(name,ruc,phone) VALUES($1,$2,$3) RETURNING *', [
        name,
        ruc,
        '032420000',
      ])
      .then(({ rows }) => rows[0]);
  own = await insert('Cooperativa Ambato', '0011111111111');
  other = await insert('Cooperativa Quito', '1790011674001');
  const users = [
    ['admin@ambato.ec', 'COOPERATIVE_ADMIN', own.id],
    ['clerk@ambato.ec', 'CLERK', own.id],
    ['admin@quito.ec', 'COOPERATIVE_ADMIN', other.id],
    ['root@example.ec', 'SYSTEM_ADMIN', null],
    ['cliente@example.ec', 'CUSTOMER', null],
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

test('el personal consulta solo el perfil de su cooperativa', async () => {
  for (const email of ['admin@ambato.ec', 'clerk@ambato.ec']) {
    const response = await (await as(email)).request('/api/v1/cooperatives/me');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect((await response.json()).profile).toEqual({
      name: 'Cooperativa Ambato',
      phone: '032420000',
      address: null,
      description: null,
      primaryColor: null,
      secondaryColor: null,
      hasLogo: false,
      logoVersion: null,
    });
  }
  const quito = await (await as('admin@quito.ec')).request('/api/v1/cooperatives/me');
  expect((await quito.json()).profile.name).toBe('Cooperativa Quito');
});

test('sin sesión responde 401 y otros roles reciben 403', async () => {
  expect((await new Browser().request('/api/v1/cooperatives/me')).status).toBe(401);
  for (const email of ['root@example.ec', 'cliente@example.ec'])
    expect((await (await as(email)).request('/api/v1/cooperatives/me')).status).toBe(403);
});

test('el administrador edita su perfil y no afecta a otra cooperativa', async () => {
  const admin = await as('admin@ambato.ec');
  const response = await admin.request('/api/v1/cooperatives/me', {
    method: 'PATCH',
    json: {
      name: '  Cooperativa Ambato Express ',
      phone: '099 123 4567',
      address: 'Av. Cevallos 1-23',
      description: 'Servicio Ambato - Quito desde 1980.',
      primaryColor: '#0A5AA0',
      secondaryColor: '#f2b705',
    },
  });
  expect(response.status).toBe(200);
  expect((await response.json()).profile).toMatchObject({
    name: 'Cooperativa Ambato Express',
    phone: '0991234567',
    address: 'Av. Cevallos 1-23',
    description: 'Servicio Ambato - Quito desde 1980.',
    primaryColor: '#0a5aa0',
    secondaryColor: '#f2b705',
  });
  const untouched = await cooperativeRow(other.id);
  expect(untouched).toMatchObject({ name: 'Cooperativa Quito', primary_color: null });
  expect((await cooperativeRow(own.id)).ruc).toBe('0011111111111');
});

test('un oficinista no puede editar el perfil', async () => {
  const clerk = await as('clerk@ambato.ec');
  const response = await clerk.request('/api/v1/cooperatives/me', {
    method: 'PATCH',
    json: { name: 'Otro nombre' },
  });
  expect(response.status).toBe(403);
  expect((await cooperativeRow(own.id)).name).toBe('Cooperativa Ambato');
});

test.each([
  [{ name: 'Nuevo nombre', primaryColor: 'azul' }, 'profile.primaryColor'],
  [{ name: 'X' }, 'profile.name'],
  [{ phone: '12345' }, 'profile.phone'],
  [{ description: 'a'.repeat(501) }, 'profile.description'],
  [{ ruc: '1790011674001' }, undefined],
  [{}, undefined],
])('valida %p antes de guardar y no escribe parcialmente', async (body, field) => {
  const admin = await as('admin@ambato.ec');
  const before = await cooperativeRow(own.id);
  const response = await admin.request('/api/v1/cooperatives/me', { method: 'PATCH', json: body });
  expect(response.status).toBe(400);
  const { error } = await response.json();
  expect(error.code).toBe('VALIDATION_ERROR');
  expect(error.field).toBe(field);
  expect(await cooperativeRow(own.id)).toEqual(before);
});

test('sin CSRF no se modifica el perfil', async () => {
  const admin = await as('admin@ambato.ec');
  admin.csrf = 'manipulado';
  const response = await admin.request('/api/v1/cooperatives/me', {
    method: 'PATCH',
    json: { name: 'Nombre sin CSRF' },
  });
  expect(response.status).toBe(403);
  expect((await cooperativeRow(own.id)).name).toBe('Cooperativa Ambato');
});

test('el administrador sube un logo y el personal lo descarga', async () => {
  const bytes = await png();
  const admin = await as('admin@ambato.ec');
  const upload = await admin.request('/api/v1/cooperatives/me/logo', {
    method: 'PUT',
    form: logoForm(bytes),
  });
  expect(upload.status).toBe(200);
  const { profile } = await upload.json();
  expect(profile.hasLogo).toBe(true);
  expect(Number.isSafeInteger(profile.logoVersion)).toBe(true);

  const clerk = await as('clerk@ambato.ec');
  const logo = await clerk.request('/api/v1/cooperatives/me/logo');
  expect(logo.status).toBe(200);
  expect(logo.headers.get('content-type')).toBe('image/png');
  expect(logo.headers.get('x-content-type-options')).toBe('nosniff');
  expect(Buffer.from(await logo.arrayBuffer()).equals(bytes)).toBe(true);

  const quito = await as('admin@quito.ec');
  expect((await quito.request('/api/v1/cooperatives/me/logo')).status).toBe(404);
});

test('rechaza logos que no son imágenes válidas, muy grandes o sin multipart', async () => {
  const admin = await as('admin@ambato.ec');
  const put = (form) => admin.request('/api/v1/cooperatives/me/logo', { method: 'PUT', form });
  expect((await put(logoForm(Buffer.from('no es una imagen')))).status).toBe(400);
  expect((await put(logoForm(await png(), 'logo.gif', 'image/gif'))).status).toBe(400);
  expect((await put(logoForm(await png(2100, 10)))).status).toBe(400);
  expect((await put(logoForm(Buffer.alloc(1_048_577, 1)))).status).toBe(413);
  const json = await admin.request('/api/v1/cooperatives/me/logo', {
    method: 'PUT',
    json: { logo: 'x' },
  });
  expect(json.status).toBe(415);
  const clerk = await as('clerk@ambato.ec');
  const clerkUpload = await clerk.request('/api/v1/cooperatives/me/logo', {
    method: 'PUT',
    form: logoForm(await png()),
  });
  expect(clerkUpload.status).toBe(403);
  expect((await pool.query('SELECT count(*)::int AS n FROM cooperative_logos')).rows[0].n).toBe(0);
});

test('la base rechaza colores con formato inválido', async () => {
  await expect(
    pool.query("UPDATE cooperatives SET primary_color='red' WHERE id=$1", [own.id]),
  ).rejects.toMatchObject({ constraint: 'cooperatives_primary_color_format' });
});

test('la migración se revierte y se vuelve a aplicar', async () => {
  // Retira por nombre las migraciones posteriores, sin suponer que esta es la última.
  await rollbackBefore(pool, '1794460000000-cooperative-profile');
  runMigration('down');
  const columns = async () =>
    (
      await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name='cooperatives' AND column_name='primary_color'",
      )
    ).rowCount;
  expect(await columns()).toBe(0);
  runMigration('up');
  expect(await columns()).toBe(1);
});

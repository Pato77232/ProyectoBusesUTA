// CRF-000023 (C-23): registro con perfil y API del perfil del cliente, con PostgreSQL real.
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const createApp = require('../../../src/app');
const { createAuthModule } = require('../../../src/modules/auth');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool, clearAuth } = require('../../helpers/database');
const { rollbackBefore } = require('../../helpers/migration-target');

const password = 'contraseña ficticia de prueba';
const env = { JWT_SECRET: 'test-only-secret-not-for-production-123456789', JWT_EXPIRES_IN: '30m' };
const THIS_MIGRATION = '1794520000000-customer-profiles';
const CEDULA = '1710034065';
const OTHER_CEDULA = '0926687856';
const essentials = { fullName: 'Ana Pérez', identificationNumber: CEDULA, birthDate: '1990-05-04' };
const billing = {
  identification: '0990004196001',
  name: 'Comercial Ana S.A.',
  address: 'Av. Cevallos y Montalvo, Ambato',
  phone: '032 420 000',
  email: 'facturas@example.ec',
};
let pool;
let server;
let url;
let hash;

class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }
  async request(path, method = 'GET', body) {
    const headers = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-Token'] = this.csrf;
    }
    const response = await fetch(url + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0];
      const split = first.indexOf('=');
      this.cookies.set(first.slice(0, split), first.slice(split + 1));
    }
    return response;
  }
  async token() {
    this.csrf = (await (await this.request('/api/v1/auth/csrf')).json()).csrfToken;
  }
  async login(email) {
    await this.token();
    const response = await this.request('/api/v1/auth/login', 'POST', { email, password });
    await this.token();
    return response;
  }
}

async function createUser(email, role = 'CUSTOMER', cooperativeId = null) {
  await pool.query(
    'INSERT INTO users(id,email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4,$5)',
    [randomUUID(), email, hash, role, cooperativeId],
  );
}

beforeAll(async () => {
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(password);
});
beforeEach(async () => {
  await clearAuth(pool);
  const auth = await createAuthModule({ pool, env });
  server = http.createServer(createApp({ auth, pool, trustProxy: true }));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  url = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});
afterAll(async () => {
  if (pool) {
    await clearAuth(pool);
    await pool.end();
  }
});

test('el registro con perfil crea la cuenta y su perfil en una sola operación', async () => {
  const browser = new Browser();
  await browser.token();
  const response = await browser.request('/api/v1/auth/register', 'POST', {
    email: 'ana@example.ec',
    password,
    ...essentials,
  });
  expect(response.status).toBe(201);
  await browser.login('ana@example.ec');
  const profile = await (await browser.request('/api/v1/auth/profile')).json();
  expect(profile).toEqual({
    email: 'ana@example.ec',
    complete: true,
    profile: { ...essentials, billing: null },
  });
});

test('una cédula ya registrada responde el conflicto genérico y no crea la cuenta', async () => {
  const browser = new Browser();
  await browser.token();
  const first = { email: 'ana@example.ec', password, ...essentials };
  expect((await browser.request('/api/v1/auth/register', 'POST', first)).status).toBe(201);
  const second = await browser.request('/api/v1/auth/register', 'POST', {
    ...first,
    email: 'otra@example.ec',
  });
  expect(second.status).toBe(409);
  expect((await second.json()).error).toEqual({
    code: 'REGISTRATION_CONFLICT',
    message: 'No se pudo completar el registro.',
  });
  expect((await pool.query("SELECT 1 FROM users WHERE email='otra@example.ec'")).rows).toHaveLength(
    0,
  );
});

test('el registro indica el campo inválido del perfil o el dato que falta', async () => {
  const browser = new Browser();
  await browser.token();
  const minor = await browser.request('/api/v1/auth/register', 'POST', {
    email: 'joven@example.ec',
    password,
    ...essentials,
    birthDate: '2015-01-01',
  });
  expect(minor.status).toBe(400);
  expect((await minor.json()).error).toMatchObject({
    code: 'VALIDATION_ERROR',
    field: 'birthDate',
  });
  const partial = await browser.request('/api/v1/auth/register', 'POST', {
    email: 'joven@example.ec',
    password,
    fullName: 'Ana Pérez',
  });
  expect(partial.status).toBe(400);
  expect((await partial.json()).error.field).toBe('identificationNumber');
  expect((await pool.query('SELECT 1 FROM users')).rows).toHaveLength(0);
});

test('una cuenta sin perfil lo completa, agrega facturación y no puede cambiar la cédula', async () => {
  await createUser('vieja@example.ec');
  const browser = new Browser();
  await browser.login('vieja@example.ec');
  expect(await (await browser.request('/api/v1/auth/profile')).json()).toEqual({
    email: 'vieja@example.ec',
    complete: false,
    profile: null,
  });
  const saved = await browser.request('/api/v1/auth/profile', 'PUT', { ...essentials, billing });
  expect(saved.status).toBe(200);
  expect((await saved.json()).profile.billing).toEqual({ ...billing, phone: '032420000' });
  const changed = await browser.request('/api/v1/auth/profile', 'PUT', {
    ...essentials,
    identificationNumber: OTHER_CEDULA,
  });
  expect(changed.status).toBe(409);
  expect((await changed.json()).error).toMatchObject({
    code: 'PROFILE_IDENTIFICATION_LOCKED',
    field: 'identificationNumber',
  });
  const cleared = await browser.request('/api/v1/auth/profile', 'PUT', essentials);
  expect((await cleared.json()).profile.billing).toBeNull();
});

test('la cédula de otra cuenta se rechaza con el campo y la facturación es completa o vacía', async () => {
  await createUser('ana@example.ec');
  await createUser('luis@example.ec');
  const ana = new Browser();
  await ana.login('ana@example.ec');
  expect((await ana.request('/api/v1/auth/profile', 'PUT', essentials)).status).toBe(200);
  const luis = new Browser();
  await luis.login('luis@example.ec');
  const taken = await luis.request('/api/v1/auth/profile', 'PUT', essentials);
  expect(taken.status).toBe(409);
  expect((await taken.json()).error).toMatchObject({
    code: 'PROFILE_IDENTIFICATION_TAKEN',
    field: 'identificationNumber',
  });
  const partial = await luis.request('/api/v1/auth/profile', 'PUT', {
    ...essentials,
    identificationNumber: OTHER_CEDULA,
    billing: { ...billing, address: '' },
  });
  expect((await partial.json()).error).toMatchObject({
    code: 'VALIDATION_ERROR',
    field: 'billing',
  });
  await expect(
    pool.query(
      "INSERT INTO customer_profiles(user_id,identification_number,full_name,birth_date,billing_name) SELECT id,'0926687856','Luis','1990-01-01','Solo nombre' FROM users WHERE email='luis@example.ec'",
    ),
  ).rejects.toMatchObject({ constraint: 'customer_profiles_billing_complete' });
});

test('el perfil exige sesión de cliente y CSRF al guardar', async () => {
  const anonymous = new Browser();
  expect((await anonymous.request('/api/v1/auth/profile')).status).toBe(401);
  await createUser('admin@example.ec', 'SYSTEM_ADMIN');
  const admin = new Browser();
  await admin.login('admin@example.ec');
  expect((await admin.request('/api/v1/auth/profile')).status).toBe(403);
  await createUser('ana@example.ec');
  const customer = new Browser();
  await customer.login('ana@example.ec');
  customer.csrf = 'manipulado';
  expect((await customer.request('/api/v1/auth/profile', 'PUT', essentials)).status).toBe(403);
  expect((await pool.query('SELECT 1 FROM customer_profiles')).rows).toHaveLength(0);
});

test('la migración se revierte y se vuelve a aplicar', async () => {
  await rollbackBefore(pool, THIS_MIGRATION);
  runMigration('down');
  const exists = async () =>
    (await pool.query("SELECT to_regclass('customer_profiles') AS name")).rows[0].name;
  expect(await exists()).toBeNull();
  runMigration('up');
  expect(await exists()).toBe('customer_profiles');
});

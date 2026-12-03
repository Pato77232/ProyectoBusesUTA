// CRF-000030 T1a: rol chofer y alta de choferes por el administrador, con PostgreSQL real.
const http = require('node:http');
const createApp = require('../../../src/app');
const { createAuthModule } = require('../../../src/modules/auth');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../../helpers/database');
const { rollbackBefore } = require('../../helpers/migration-target');
const { assertTestDatabase } = require('../../../scripts/test-database');
const SessionBrowser = require('../../helpers/session-browser');

const PASSWORD = 'contraseña ficticia de prueba';
const env = { JWT_SECRET: 'test-only-driver-secret-not-for-production-123' };
const THIS_MIGRATION = '1794570000000-driver-role';
const driverPath = '/api/v1/auth/drivers';
const body = { email: 'chofer@example.ec', password: PASSWORD };
let pool;
let server;
let baseUrl;
let cooperativeId;
let otherCooperativeId;
let passwordHash;

async function seedIdentity(role, cooperative = cooperativeId) {
  const internal = ['COOPERATIVE_ADMIN', 'CLERK', 'DRIVER'].includes(role);
  await pool.query(
    'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
    [`${role.toLowerCase()}@example.ec`, passwordHash, role, internal ? cooperative : null],
  );
}

async function signIn(role = 'COOPERATIVE_ADMIN') {
  const browser = new SessionBrowser(baseUrl);
  await browser.login(`${role.toLowerCase()}@example.ec`, PASSWORD);
  return browser;
}

async function attemptLogin(email) {
  const browser = new SessionBrowser(baseUrl);
  await browser.token();
  return browser.request('/api/v1/auth/login', 'POST', { email, password: PASSWORD });
}

const users = async (email) =>
  (await pool.query('SELECT * FROM users WHERE email=$1', [email])).rows;

beforeAll(async () => {
  runMigration();
  pool = testPool();
  passwordHash = await (await createHasher()).hash(PASSWORD);
});

beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE auth_sessions, users, cooperatives CASCADE');
  const insert = async (name, ruc) =>
    (await pool.query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING id', [name, ruc]))
      .rows[0].id;
  cooperativeId = await insert('Cooperativa principal', '0012345678911');
  otherCooperativeId = await insert('Cooperativa ajena', '0012345678912');
  for (const role of ['SYSTEM_ADMIN', 'CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK', 'DRIVER']) {
    await seedIdentity(role);
  }
  const auth = await createAuthModule({ pool, env });
  server = http.createServer(createApp({ auth, pool }));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

afterAll(async () => {
  if (!pool) return;
  // La migración se niega a revertir con choferes: no se dejan en la base compartida.
  await pool.query(
    "DELETE FROM auth_sessions WHERE user_id IN (SELECT id FROM users WHERE role='DRIVER')",
  );
  await pool.query("DELETE FROM users WHERE role='DRIVER'");
  await pool.end();
});

test('el administrador crea un chofer en su cooperativa y el chofer inicia sesión', async () => {
  const admin = await signIn();
  const response = await admin.request(driverPath, 'POST', {
    ...body,
    email: ' CHOFER@EXAMPLE.EC ',
  });
  expect(response.status).toBe(201);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.getSetCookie()).toEqual([]);
  const { user } = await response.json();
  expect(user).toEqual({
    id: expect.any(String),
    email: body.email,
    role: 'DRIVER',
    cooperative_id: cooperativeId,
  });
  expect((await users(body.email))[0].password_hash).toMatch(/^\$argon2id\$/);
  const driver = new SessionBrowser(baseUrl);
  await driver.login(body.email, PASSWORD);
  expect(await (await driver.request('/api/v1/auth/me')).json()).toEqual({ user });
});

test.each(['SYSTEM_ADMIN', 'CUSTOMER', 'CLERK', 'DRIVER'])(
  '%s no puede crear choferes',
  async (role) => {
    const browser = await signIn(role);
    expect((await browser.request(driverPath, 'POST', body)).status).toBe(403);
    expect(await users(body.email)).toHaveLength(0);
  },
);

test('el chofer no obtiene permisos de otros roles', async () => {
  const driver = await signIn('DRIVER');
  const clerk = { email: 'otro@example.ec', password: PASSWORD };
  expect((await driver.request('/api/v1/auth/clerks', 'POST', clerk)).status).toBe(403);
  expect((await driver.request('/api/v1/auth/profile')).status).toBe(403);
  expect(await users(clerk.email)).toHaveLength(0);
});

test('sin sesión, sin CSRF o con rol o cooperativa en el cuerpo no se crea el chofer', async () => {
  expect((await new SessionBrowser(baseUrl).request(driverPath, 'POST', body)).status).toBe(401);
  const admin = await signIn();
  expect((await admin.request(driverPath, 'POST', body, 'incorrecto')).status).toBe(403);
  for (const invalid of [
    {},
    { ...body, password: 'corta' },
    { ...body, role: 'COOPERATIVE_ADMIN' },
    { ...body, cooperative_id: otherCooperativeId },
  ]) {
    expect((await admin.request(driverPath, 'POST', invalid)).status).toBe(400);
  }
  expect(await users(body.email)).toHaveLength(0);
});

test('un correo existente no crea otra cuenta', async () => {
  const admin = await signIn();
  const duplicate = await admin.request(driverPath, 'POST', {
    ...body,
    email: 'CLERK@example.ec',
  });
  expect(duplicate.status).toBe(409);
  expect((await duplicate.json()).error.code).toBe('REGISTRATION_CONFLICT');
  expect((await users('clerk@example.ec'))[0].role).toBe('CLERK');
});

test('con la cooperativa inactiva el chofer no inicia sesión y pierde la sesión abierta', async () => {
  const driver = await signIn('DRIVER');
  await pool.query("UPDATE cooperatives SET status='INACTIVE' WHERE id=$1", [cooperativeId]);
  expect((await driver.request('/api/v1/auth/me')).status).toBe(401);
  expect((await attemptLogin('driver@example.ec')).status).toBe(401);
});

test('la base exige cooperativa para el chofer', async () => {
  await expect(
    pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('sin@example.ec',$1,'DRIVER',NULL)",
      [passwordHash],
    ),
  ).rejects.toMatchObject({ code: '23514', constraint: 'users_cooperative_role_check' });
  // Un rol desconocido viola ambas restricciones; PostgreSQL informa la primera que evalúa.
  await expect(
    pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('x@example.ec',$1,'CONTROLLER',$2)",
      [passwordHash, cooperativeId],
    ),
  ).rejects.toMatchObject({
    code: '23514',
    constraint: expect.stringMatching(/^users_(cooperative_)?role_check$/),
  });
});

test('la migración no se revierte con choferes y se revierte y reaplica sin ellos', async () => {
  await rollbackBefore(pool, THIS_MIGRATION);
  expect(() => runMigration('down')).toThrow();
  expect((await users('driver@example.ec'))[0].role).toBe('DRIVER');
  await pool.query("DELETE FROM users WHERE role='DRIVER'");
  runMigration('down');
  await expect(
    pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('v@example.ec',$1,'DRIVER',$2)",
      [passwordHash, cooperativeId],
    ),
  ).rejects.toMatchObject({ code: '23514' });
  runMigration('up');
  await seedIdentity('DRIVER');
  expect((await users('driver@example.ec'))[0].role).toBe('DRIVER');
});

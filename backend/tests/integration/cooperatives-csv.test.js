const http = require('node:http');
const createApp = require('../../src/app');
const { createAuthModule } = require('../../src/modules/auth');
const { createTenantsModule } = require('../../src/modules/tenants');
const { createHasher } = require('../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../helpers/database');
const { assertTestDatabase } = require('../../scripts/test-database');

const PASSWORD = 'contraseña ficticia exportación cooperativas';
const env = { JWT_SECRET: 'test-only-cooperatives-csv-secret-1234567890' };
let pool;
let hash;
let server;
let url;
let exportedCooperative;

class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }

  async request(path) {
    const headers = {
      cookie: [...this.cookies].map(([key, value]) => key + '=' + value).join('; '),
    };
    const response = await fetch(url + path, { headers });
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0];
      const separator = first.indexOf('=');
      this.cookies.set(first.slice(0, separator), first.slice(separator + 1));
    }
    return response;
  }

  async token() {
    const response = await this.request('/api/v1/auth/csrf');
    this.csrf = (await response.json()).csrfToken;
  }

  async signIn(role = 'SYSTEM_ADMIN') {
    await this.token();
    const response = await fetch(url + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        cookie: [...this.cookies].map(([key, value]) => key + '=' + value).join('; '),
        'Content-Type': 'application/json',
        'X-CSRF-Token': this.csrf,
      },
      body: JSON.stringify({
        email: role.toLowerCase() + '@example.ec',
        password: PASSWORD,
      }),
    });
    expect(response.status).toBe(200);
    for (const cookie of response.headers.getSetCookie()) {
      const first = cookie.split(';')[0];
      const separator = first.indexOf('=');
      this.cookies.set(first.slice(0, separator), first.slice(separator + 1));
    }
    await this.token();
  }
}

beforeAll(async () => {
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(PASSWORD);
});

beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE auth_sessions, users, cooperatives CASCADE');
  exportedCooperative = (
    await pool.query(
      'INSERT INTO cooperatives(name,ruc,email,phone,address) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [
        'Águila, "Express"',
        '0011111111111',
        'contacto@example.ec',
        '0999999999',
        'Calle 1,\r\nAmbato',
      ],
    )
  ).rows[0];
  for (const role of ['SYSTEM_ADMIN', 'CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK']) {
    const cooperativeId = ['COOPERATIVE_ADMIN', 'CLERK'].includes(role)
      ? exportedCooperative.id
      : null;
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [role.toLowerCase() + '@example.ec', hash, role, cooperativeId],
    );
  }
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

test('SYSTEM_ADMIN descarga CSV con los seis campos y celdas especiales escapadas', async () => {
  const browser = new Browser();
  await browser.signIn();
  const response = await browser.request('/api/v1/cooperatives/export.csv');

  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('text/csv; charset=utf-8');
  expect(response.headers.get('content-disposition')).toBe(
    'attachment; filename="cooperativas.csv"',
  );
  expect(response.headers.get('cache-control')).toBe('no-store');

  const csv = Buffer.from(await response.arrayBuffer()).toString('utf8');
  expect(csv).toBe(
    '\uFEFF"Nombre";"RUC";"Correo electrónico";"Teléfono";"Dirección";"Fecha de registro"\r\n' +
      '"Águila, ""Express""";"\'0011111111111";"contacto@example.ec";"\'0999999999";"Calle 1,\r\nAmbato";"' +
      exportedCooperative.created_at.toISOString() +
      '"\r\n',
  );
});

test('neutraliza fórmulas en valores descargados por el endpoint', async () => {
  await pool.query('UPDATE cooperatives SET name=$1,address=$2 WHERE id=$3', [
    '=1+1',
    ' @SUM(1,1)',
    exportedCooperative.id,
  ]);
  const browser = new Browser();
  await browser.signIn();
  const response = await browser.request('/api/v1/cooperatives/export.csv');

  expect(response.status).toBe(200);
  const csv = Buffer.from(await response.arrayBuffer()).toString('utf8');
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain('"\' @SUM(1,1)"');
});
test.each(['CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK'])(
  '%s no puede descargar el CSV',
  async (role) => {
    const browser = new Browser();
    await browser.signIn(role);
    expect((await browser.request('/api/v1/cooperatives/export.csv')).status).toBe(403);
  },
);

test('sin sesión vigente no puede descargar el CSV', async () => {
  const browser = new Browser();
  expect((await browser.request('/api/v1/cooperatives/export.csv')).status).toBe(401);
});

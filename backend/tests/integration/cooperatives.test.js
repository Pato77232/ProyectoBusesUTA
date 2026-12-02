const http = require('node:http');
const { randomUUID } = require('node:crypto');
const createApp = require('../../src/app');
const { createAuthModule } = require('../../src/modules/auth');
const { createTenantsModule } = require('../../src/modules/tenants');
const { createHasher } = require('../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../helpers/database');
const { assertTestDatabase } = require('../../scripts/test-database');
const PASSWORD = 'contraseña ficticia cooperativas';
const env = { JWT_SECRET: 'test-only-cooperatives-secret-not-for-production-12345' };
// VALID-01 (CRF-000011): RUC con dígito verificador válido; las altas por la API ya lo exigen.
const payload = { name: 'Cooperativa de prueba', ruc: '1791000013001' };
// TENANTS-02: el alta exige la cuenta del administrador principal.
const adminAccount = {
  email: 'principal@example.ec',
  password: 'contraseña del administrador principal',
};
let pool, hash, server, url, baselineCooperatives;
class Browser {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }
  async request(path, method = 'GET', body, csrf = this.csrf) {
    const headers = { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') };
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      headers['X-CSRF-Token'] = csrf;
    }
    const res = await fetch(url + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const cookie of res.headers.getSetCookie()) {
      const first = cookie.split(';')[0];
      const i = first.indexOf('=');
      this.cookies.set(first.slice(0, i), first.slice(i + 1));
    }
    return res;
  }
  async token() {
    const res = await this.request('/api/v1/auth/csrf');
    this.csrf = (await res.json()).csrfToken;
  }
  async signIn(role = 'SYSTEM_ADMIN') {
    await this.token();
    const res = await this.request('/api/v1/auth/login', 'POST', {
      email: `${role.toLowerCase()}@example.ec`,
      password: PASSWORD,
    });
    expect(res.status).toBe(200);
    await this.token();
  }
  create(body = payload, csrf = this.csrf, admin = adminAccount) {
    return this.register({ cooperative: body, admin }, csrf);
  }
  register(body, csrf = this.csrf) {
    return this.request('/api/v1/cooperatives', 'POST', body, csrf);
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
  baselineCooperatives = (
    await pool.query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING *', [
      'Cooperativa inicial',
      '1791000021001',
    ])
  ).rows;
  for (const role of ['SYSTEM_ADMIN', 'CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK']) {
    const cooperativeId = ['COOPERATIVE_ADMIN', 'CLERK'].includes(role)
      ? baselineCooperatives[0].id
      : null;
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4)',
      [`${role.toLowerCase()}@example.ec`, hash, role, cooperativeId],
    );
  }
  const auth = await createAuthModule({ pool, env });
  const tenants = createTenantsModule({ pool, auth });
  server = http.createServer(createApp({ auth, tenants, pool }));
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
  if (pool) await pool.end();
});
// TENANTS-02: sustituye la prueba que exigía crear una cooperativa sin administrador.
test('SYSTEM_ADMIN crea la cooperativa y su administrador principal juntos', async () => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.create(
    {
      ...payload,
      name: '  Cooperativa UTA  ',
      email: ' CONTACTO@EXAMPLE.EC ',
      phone: '  0991234567  ',
      address: '  Ambato  ',
    },
    browser.csrf,
    { ...adminAccount, email: ' Principal@Example.EC ' },
  );
  expect(res.status).toBe(201);
  expect(res.headers.get('cache-control')).toBe('no-store');
  const body = await res.json();
  const { cooperative, admin } = body;
  expect(cooperative).toEqual({
    id: expect.any(String),
    name: 'Cooperativa UTA',
    ruc: payload.ruc,
    email: 'contacto@example.ec',
    phone: '0991234567',
    address: 'Ambato',
    status: 'ACTIVE',
    created_at: expect.any(String),
    updated_at: expect.any(String),
  });
  expect(admin).toEqual({
    id: expect.any(String),
    email: 'principal@example.ec',
    role: 'COOPERATIVE_ADMIN',
    cooperative_id: cooperative.id,
  });
  expect(JSON.stringify(body)).not.toContain(adminAccount.password);
  expect(
    (await pool.query('SELECT id FROM cooperatives WHERE ruc=$1', [payload.ruc])).rows[0].id,
  ).toBe(cooperative.id);
  const stored = (
    await pool.query('SELECT role,cooperative_id,password_hash FROM users WHERE email=$1', [
      'principal@example.ec',
    ])
  ).rows;
  expect(stored).toEqual([
    {
      role: 'COOPERATIVE_ADMIN',
      cooperative_id: cooperative.id,
      password_hash: expect.not.stringContaining(adminAccount.password),
    },
  ]);
  const login = await new Browser();
  await login.token();
  expect(
    (
      await login.request('/api/v1/auth/login', 'POST', {
        email: 'principal@example.ec',
        password: adminAccount.password,
      })
    ).status,
  ).toBe(200);
});
test('un correo de administrador ocupado revierte también la cooperativa', async () => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.create(payload, browser.csrf, {
    ...adminAccount,
    email: 'customer@example.ec',
  });
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({
    error: { code: 'ADMIN_ALREADY_EXISTS', message: 'Ya existe una cuenta con ese correo.' },
  });
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
  expect((await pool.query('SELECT count(*)::int AS count FROM users')).rows[0].count).toBe(4);
});
test('un RUC duplicado no crea la cuenta del administrador', async () => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.create({ ...payload, ruc: baselineCooperatives[0].ruc });
  expect(res.status).toBe(409);
  expect((await res.json()).error.code).toBe('COOPERATIVE_ALREADY_EXISTS');
  expect(
    (await pool.query('SELECT id FROM users WHERE email=$1', [adminAccount.email])).rows,
  ).toEqual([]);
});
test('sin administrador o con credenciales inválidas no se escribe nada', async () => {
  const browser = new Browser();
  await browser.signIn();
  for (const body of [payload, { cooperative: payload }, { admin: adminAccount }]) {
    const res = await browser.register(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  }
  for (const admin of [
    { email: 'sin-arroba', password: adminAccount.password },
    { email: 'ok@example.ec', password: 'corta' },
    { ...adminAccount, role: 'SYSTEM_ADMIN' },
    null,
  ]) {
    const res = await browser.create(payload, browser.csrf, admin);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('ADMIN_VALIDATION_ERROR');
  }
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
  expect((await pool.query('SELECT count(*)::int AS count FROM users')).rows[0].count).toBe(4);
});
test('SYSTEM_ADMIN lista cooperativas ordenadas sin datos de contacto', async () => {
  const browser = new Browser();
  await browser.signIn();
  const inserted = (
    await pool.query(
      'INSERT INTO cooperatives(name,ruc,email,phone,address) VALUES($1,$2,$3,$4,$5) RETURNING id',
      ['Alfa', '0011111111111', 'contacto@example.ec', '0999999999', 'Ambato'],
    )
  ).rows[0];
  const response = await browser.request('/api/v1/cooperatives');
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual({
    cooperatives: [
      { id: inserted.id, name: 'Alfa', ruc: '0011111111111', status: 'ACTIVE' },
      {
        id: baselineCooperatives[0].id,
        name: 'Cooperativa inicial',
        ruc: '1791000021001',
        status: 'ACTIVE',
      },
    ],
  });
});
test('SYSTEM_ADMIN consulta, edita, inactiva y reactiva sin borrar datos ni sesiones', async () => {
  const admin = new Browser();
  await admin.signIn();
  const cooperativeId = baselineCooperatives[0].id;
  const staff = new Browser();
  await staff.signIn('COOPERATIVE_ADMIN');

  const detail = await admin.request(`/api/v1/cooperatives/${cooperativeId}`);
  expect(detail.status).toBe(200);
  expect((await detail.json()).cooperative).toMatchObject({
    id: cooperativeId,
    name: 'Cooperativa inicial',
    ruc: '1791000021001',
    status: 'ACTIVE',
  });
  const update = await admin.request(`/api/v1/cooperatives/${cooperativeId}`, 'PATCH', {
    name: 'Cooperativa actualizada',
    address: 'Ambato',
  });
  expect(update.status).toBe(200);
  expect((await update.json()).cooperative).toMatchObject({
    name: 'Cooperativa actualizada',
    address: 'Ambato',
  });

  const inactive = await admin.request(`/api/v1/cooperatives/${cooperativeId}/status`, 'PATCH', {
    status: 'INACTIVE',
  });
  expect(inactive.status).toBe(200);
  expect((await inactive.json()).cooperative).toEqual({ id: cooperativeId, status: 'INACTIVE' });
  expect((await staff.request('/api/v1/auth/me')).status).toBe(401);
  const freshLogin = new Browser();
  await freshLogin.token();
  expect(
    (
      await freshLogin.request('/api/v1/auth/login', 'POST', {
        email: 'cooperative_admin@example.ec',
        password: PASSWORD,
      })
    ).status,
  ).toBe(401);
  const newAdmin = await admin.request(`/api/v1/cooperatives/${cooperativeId}/admins`, 'POST', {
    email: 'another-admin@example.ec',
    password: 'contraseña nueva del administrador',
  });
  expect(newAdmin.status).toBe(409);
  expect((await newAdmin.json()).error.code).toBe('COOPERATIVE_INACTIVE');
  expect(
    (await pool.query('SELECT id,status,name FROM cooperatives WHERE id=$1', [cooperativeId])).rows,
  ).toEqual([{ id: cooperativeId, status: 'INACTIVE', name: 'Cooperativa actualizada' }]);
  expect(
    (
      await pool.query(
        "SELECT count(*)::int AS count FROM users WHERE cooperative_id=$1 AND role='COOPERATIVE_ADMIN'",
        [cooperativeId],
      )
    ).rows[0].count,
  ).toBe(1);

  const active = await admin.request(`/api/v1/cooperatives/${cooperativeId}/status`, 'PATCH', {
    status: 'ACTIVE',
  });
  expect(active.status).toBe(200);
  expect((await staff.request('/api/v1/auth/me')).status).toBe(200);
});
test('rechaza actualización vacía y estado no permitido sin alterar la cooperativa', async () => {
  const admin = new Browser();
  await admin.signIn();
  const id = baselineCooperatives[0].id;
  const empty = await admin.request(`/api/v1/cooperatives/${id}`, 'PATCH', {});
  expect(empty.status).toBe(400);
  const invalid = await admin.request(`/api/v1/cooperatives/${id}/status`, 'PATCH', {
    status: 'DELETED',
  });
  expect(invalid.status).toBe(400);
  expect(
    (await pool.query('SELECT status,name FROM cooperatives WHERE id=$1', [id])).rows[0],
  ).toEqual({ status: 'ACTIVE', name: 'Cooperativa inicial' });
});
test.each(['CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK'])(
  '%s no consulta el catálogo global',
  async (role) => {
    const browser = new Browser();
    await browser.signIn(role);
    expect((await browser.request('/api/v1/cooperatives')).status).toBe(403);
  },
);
test('sin sesión vigente no se consulta el catálogo global', async () => {
  const browser = new Browser();
  expect((await browser.request('/api/v1/cooperatives')).status).toBe(401);
  await browser.signIn();
  await pool.query('UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP');
  expect((await browser.request('/api/v1/cooperatives')).status).toBe(401);
});
test('opcionales omitidos o vacíos se guardan como null', async () => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.create({ ...payload, email: ' ', phone: null });
  expect(res.status).toBe(201);
  expect((await res.json()).cooperative).toMatchObject({ email: null, phone: null, address: null });
});
test.each(['CUSTOMER', 'COOPERATIVE_ADMIN', 'CLERK'])(
  '%s recibe 403 y no escribe',
  async (role) => {
    const browser = new Browser();
    await browser.signIn(role);
    expect((await browser.create()).status).toBe(403);
    expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
  },
);
test('sesión ausente, revocada o vencida no permite crear', async () => {
  const browser = new Browser();
  expect((await browser.create()).status).toBe(401);
  await browser.signIn();
  await pool.query('UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP');
  expect((await browser.create()).status).toBe(401);
  await pool.query(
    "UPDATE auth_sessions SET revoked_at=NULL, expires_at=CURRENT_TIMESTAMP-interval '1 minute'",
  );
  expect((await browser.create()).status).toBe(401);
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
});
test('CSRF ausente o manipulado bloquea el alta', async () => {
  const browser = new Browser();
  await browser.signIn();
  expect((await browser.create(payload, '')).status).toBe(403);
  expect((await browser.create(payload, 'fake')).status).toBe(403);
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
});
test('rechaza datos inválidos, id y permisos aportados en el cuerpo', async () => {
  const browser = new Browser();
  await browser.signIn();
  for (const body of [
    {},
    { ...payload, name: ' ' },
    { ...payload, ruc: '123' },
    { ...payload, ruc: 1234567890123 },
    { ...payload, email: 'bad' },
    { ...payload, id: randomUUID() },
    { ...payload, cooperative_id: randomUUID() },
    { ...payload, role: 'SYSTEM_ADMIN' },
  ]) {
    const res = await browser.create(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  }
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
});
test('RUC duplicado y solicitudes simultáneas producen una sola fila', async () => {
  const browser = new Browser();
  await browser.signIn();
  const results = await Promise.all([browser.create(), browser.create()]);
  expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
  expect(await results.find((res) => res.status === 409).json()).toEqual({
    error: {
      code: 'COOPERATIVE_ALREADY_EXISTS',
      message: 'Ya existe una cooperativa con ese RUC.',
    },
  });
  expect((await browser.create({ ...payload, ruc: ` ${payload.ruc} ` })).status).toBe(409);
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toHaveLength(
    baselineCooperatives.length + 1,
  );
  expect(
    (await pool.query('SELECT * FROM cooperatives WHERE id=$1', [baselineCooperatives[0].id])).rows,
  ).toEqual(baselineCooperatives);
  expect(
    (await pool.query('SELECT * FROM cooperatives WHERE ruc=$1', [payload.ruc])).rows,
  ).toHaveLength(1);
});
// VALID-01 (CRF-000011): el servidor repite las reglas de la interfaz e indica el campo.
test.each([
  [
    { cooperative: { ...payload, ruc: '1791000014001' }, admin: adminAccount },
    'cooperative.ruc',
    'RUC inválido: revisa los 13 dígitos y el dígito verificador.',
  ],
  [
    { cooperative: { ...payload, ruc: '0012345678901' }, admin: adminAccount },
    'cooperative.ruc',
    'RUC inválido: revisa los 13 dígitos y el dígito verificador.',
  ],
  [
    { cooperative: { ...payload, phone: '0812345678' }, admin: adminAccount },
    'cooperative.phone',
    'Teléfono inválido: usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.',
  ],
  [
    { cooperative: { ...payload, email: 'contacto@' }, admin: adminAccount },
    'cooperative.email',
    'Correo de contacto inválido.',
  ],
  [
    { cooperative: { ...payload, name: '' }, admin: adminAccount },
    'cooperative.name',
    'Ingresa el nombre de la cooperativa.',
  ],
  [
    { cooperative: payload, admin: { ...adminAccount, email: 'principal' } },
    'admin.email',
    'Correo del administrador inválido.',
  ],
  [
    { cooperative: payload, admin: { ...adminAccount, password: 'corta' } },
    'admin.password',
    'La contraseña debe tener entre 15 y 128 caracteres.',
  ],
])('rechaza %j indicando %s sin escribir', async (body, field, message) => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.register(body);
  expect(res.status).toBe(400);
  expect((await res.json()).error).toEqual({
    code: field.startsWith('admin.') ? 'ADMIN_VALIDATION_ERROR' : 'VALIDATION_ERROR',
    message,
    field,
  });
  expect((await pool.query('SELECT * FROM cooperatives')).rows).toEqual(baselineCooperatives);
  expect(
    (await pool.query('SELECT id FROM users WHERE email=$1', [adminAccount.email])).rows,
  ).toHaveLength(0);
});
test('guarda el teléfono fijo solo con dígitos', async () => {
  const browser = new Browser();
  await browser.signIn();
  const res = await browser.create({ ...payload, phone: '(03) 242-1234' });
  expect(res.status).toBe(201);
  expect((await res.json()).cooperative.phone).toBe('032421234');
});

const { rollbackBefore } = require('../../helpers/migration-target');
const { randomUUID } = require('node:crypto');
const { setTimeout } = require('node:timers');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const {
  PgSeatTypeRepository,
  initialize,
} = require('../../../src/modules/fleet/infrastructure/pg-seat-type.repository');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const PgCooperativeRepository = require('../../../src/modules/tenants/infrastructure/pg-cooperative.repository');
const managementFactory = require('../../../src/modules/fleet/application/seat-type-management');
const createApp = require('../../../src/app');
const { createAuthModule } = require('../../../src/modules/auth');
const { createFleetModule } = require('../../../src/modules/fleet');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
let pool, fixtures, repository, buses, actor, management;
beforeAll(() => {
  runMigration();
  pool = testPool();
});
beforeEach(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE bookings, cooperatives CASCADE');
  fixtures = await fleetFixtures(pool);
  actor = { role: 'COOPERATIVE_ADMIN', cooperative_id: fixtures.first.cooperativeId };
  repository = new PgSeatTypeRepository(pool);
  buses = new PgBusRepository(pool);
  management = managementFactory({ repository });
});
afterAll(async () => {
  assertTestDatabase();
  await pool.query('TRUNCATE bookings, cooperatives CASCADE');
  await pool.end();
});
const custom = () =>
  management.create({ name: 'Ejecutivo', color: '#12abef', pricingCategory: 'VIP' }, actor);
test('cada cooperativa inicia con Normal/VIP propios y colores válidos', async () => {
  const first = await repository.list(fixtures.first.cooperativeId);
  const second = await repository.list(fixtures.second.cooperativeId);
  expect(first.map((t) => [t.systemCode, t.color])).toEqual([
    ['NORMAL', '#2563EB'],
    ['VIP', '#7C3AED'],
  ]);
  expect(first.every((t) => !second.some((s) => s.id === t.id))).toBe(true);
});
test('nombre único por tenant incluso inactivo; edición y reactivación', async () => {
  const type = await custom();
  await management.setStatus(type.id, { status: 'INACTIVE' }, actor);
  await expect(
    management.create({ name: ' ejecutivo ', color: '#000000', pricingCategory: 'NORMAL' }, actor),
  ).rejects.toMatchObject({ code: 'SEAT_TYPE_NAME_CONFLICT' });
  await expect(
    management.update(type.id, { name: 'Preferencial', color: '#abcdef' }, actor),
  ).resolves.toMatchObject({ name: 'Preferencial', color: '#ABCDEF', pricingCategory: 'VIP' });
  await expect(management.setStatus(type.id, { status: 'ACTIVE' }, actor)).resolves.toMatchObject({
    status: 'ACTIVE',
  });
});
test('no revela ni modifica tipos de otra cooperativa; Normal siempre activo', async () => {
  const type = await custom();
  const other = { ...actor, cooperative_id: fixtures.second.cooperativeId };
  await expect(management.update(type.id, { name: 'Ajeno' }, other)).rejects.toMatchObject({
    code: 'SEAT_TYPE_NOT_FOUND',
  });
  const normal = (await repository.list(actor.cooperative_id)).find(
    (t) => t.systemCode === 'NORMAL',
  );
  await expect(
    management.setStatus(normal.id, { status: 'INACTIVE' }, actor),
  ).rejects.toMatchObject({ code: 'DEFAULT_SEAT_TYPE_REQUIRED' });
});
async function requestFor(typeId, extra = {}) {
  const request = busRequest({ ...fixtures.first, data: extra });
  request.data.seatTypeAssignments = request.configuration.seats
    .filter((s) => s.category !== 'ACCESSIBLE')
    .map((s) => ({ layoutSeatKey: s.layoutSeatKey, seatTypeId: typeId }));
  return request;
}
test('asigna tipo VIP personalizado, congela descriptor y mantiene bus protegido', async () => {
  const type = await custom();
  const bus = await buses.create(await requestFor(type.id));
  await management.update(type.id, { name: 'Preferencial', color: '#FFFFFF' }, actor);
  await management.setStatus(type.id, { status: 'INACTIVE' }, actor);
  const inventory = await buses.listSeats(bus.id, actor.cooperative_id);
  expect(
    inventory.seats.every(
      (s) =>
        s.category === 'VIP' && s.seatType.name === 'Ejecutivo' && s.seatType.color === '#12ABEF',
    ),
  ).toBe(true);
  await expect(
    pool.query('UPDATE bus_seats SET offered=false WHERE bus_id=$1', [bus.id]),
  ).rejects.toMatchObject({ code: '23001' });
  await expect(
    pool.query("UPDATE bus_seat_type_assignments SET name='Otra' WHERE seat_id=$1", [
      inventory.seats[0].seatId,
    ]),
  ).rejects.toMatchObject({ code: '23001' });
});
test('rechaza asignación inactiva o de otro tenant sin crear bus', async () => {
  const type = await custom();
  await management.setStatus(type.id, { status: 'INACTIVE' }, actor);
  await expect(buses.create(await requestFor(type.id))).rejects.toMatchObject({
    code: 'SEAT_TYPE_INACTIVE',
  });
  const foreign = (await repository.list(fixtures.second.cooperativeId))[0];
  await expect(buses.create(await requestFor(foreign.id))).rejects.toMatchObject({
    code: 'SEAT_TYPE_NOT_FOUND',
  });
  expect((await pool.query('SELECT id FROM buses')).rows).toHaveLength(0);
});
test('accessible permanece no ofrecido y no recibe tipo comercial', async () => {
  const type = await custom();
  const request = await requestFor(type.id, { accessibleSeatKeys: ['deck-1-0-0'] });
  const bus = await buses.create(request);
  const result = await buses.listSeats(bus.id, actor.cooperative_id);
  expect(result.seats.find((s) => s.layoutSeatKey === 'deck-1-0-0')).toMatchObject({
    category: 'ACCESSIBLE',
    offered: false,
    seatType: null,
  });
});
test('fallo del inicializador revierte cooperativa y tipos creados por la misma transacción', async () => {
  const failed = new PgCooperativeRepository(pool, {
    initializeSeatTypes: async (input) => {
      await initialize(input);
      throw new Error('fallo simulado');
    },
  });
  await expect(failed.create({ name: 'Incompleta', ruc: '1234567890123' })).rejects.toThrow(
    'fallo simulado',
  );
  expect(
    (await pool.query("SELECT id FROM cooperatives WHERE ruc='1234567890123'")).rows,
  ).toHaveLength(0);
  expect((await pool.query('SELECT count(*)::int AS count FROM seat_types')).rows[0].count).toBe(4);
});
test('migración se revierte y reaplica, preserva asientos; down rechaza personalizados', async () => {
  await buses.create(busRequest(fixtures.first));
  const before = (await pool.query('SELECT * FROM bus_seats ORDER BY id')).rows;
  // CRF-000053: prueba la migración de tipos, no la última migración del proyecto.
  await rollbackBefore(pool, '1794410000000-cooperative-seat-types');
  runMigration('down');
  runMigration();
  expect((await pool.query('SELECT * FROM bus_seats ORDER BY id')).rows).toEqual(before);
  expect(
    (await pool.query('SELECT count(*)::int AS count FROM bus_seat_type_assignments')).rows[0]
      .count,
  ).toBe(before.length);
  await custom();
  await rollbackBefore(pool, '1794410000000-cooperative-seat-types');
  expect(() => runMigration('down')).toThrow();
  expect((await repository.list(actor.cooperative_id)).some((t) => t.name === 'Ejecutivo')).toBe(
    true,
  );
});
test('HTTP real exige sesión, rol y CSRF; crea y filtra catálogo de su cooperativa', async () => {
  const hasher = await createHasher();
  const password = 'clave de prueba crf 000050';
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('seat-admin@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [await hasher.hash(password), actor.cooperative_id],
  );
  const auth = await createAuthModule({
    pool,
    env: { JWT_SECRET: 'crf000050-test-only-secret-long-enough-123456789' },
  });
  const fleet = createFleetModule({
    pool,
    auth,
    env: { BUS_PHOTO_STORAGE_DIR: '/tmp/crf-seat-photos' },
  });
  const server = createApp({ auth, fleet, pool }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const cookies = new Map();
  async function call(path, method = 'GET', body, csrf) {
    const response = await fetch(url + '/api/v1' + path, {
      method,
      headers: {
        cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const index = pair.indexOf('=');
      cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    return response;
  }
  try {
    expect((await call('/seat-types')).status).toBe(401);
    let token = (await (await call('/auth/csrf')).json()).csrfToken;
    expect(
      (await call('/auth/login', 'POST', { email: 'seat-admin@example.ec', password }, token))
        .status,
    ).toBe(200);
    token = (await (await call('/auth/csrf')).json()).csrfToken;
    expect(
      (
        await call('/seat-types', 'POST', {
          name: 'Suite',
          color: '#123456',
          pricingCategory: 'VIP',
        })
      ).status,
    ).toBe(403);
    const created = await call(
      '/seat-types',
      'POST',
      { name: 'Suite', color: '#123456', pricingCategory: 'VIP' },
      token,
    );
    expect(created.status).toBe(201);
    const { seatType } = await created.json();
    expect(seatType.name).toBe('Suite');
    expect(
      (await call(`/seat-types/${seatType.id}/status`, 'PATCH', { status: 'INACTIVE' }, token))
        .status,
    ).toBe(200);
    expect((await (await call('/seat-types?status=ACTIVE')).json()).seatTypes).toHaveLength(2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('una desactivación confirmada mientras el alta espera el bloqueo impide asignar el tipo', async () => {
  const type = await custom();
  const request = await requestFor(type.id);
  const client = await pool.connect();
  await client.query('BEGIN');
  await client.query("UPDATE seat_types SET status='INACTIVE' WHERE id=$1", [type.id]);
  const registration = buses.create(request).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      const { rows } = await pool.query(
        "SELECT count(*)::int AS count FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'",
      );
      if (rows[0].count > 0) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await client.query('COMMIT');
    expect((await registration).error).toMatchObject({ code: 'SEAT_TYPE_INACTIVE' });
    expect((await pool.query('SELECT id FROM buses WHERE id=$1', [request.id])).rows).toHaveLength(
      0,
    );
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
test('una FK compuesta rechaza tipo de otra cooperativa incluso por SQL', async () => {
  const bus = await buses.create(busRequest(fixtures.first));
  const seat = (await pool.query('SELECT * FROM bus_seats WHERE bus_id=$1 LIMIT 1', [bus.id]))
    .rows[0];
  const foreign = (await repository.list(fixtures.second.cooperativeId))[0];
  // Asiento nuevo insertado por infraestructura QA; no se edita un asiento protegido.
  const id = randomUUID();
  await pool.query(
    "INSERT INTO bus_seats(id,bus_id,cooperative_id,layout_seat_key,label,deck,row_index,column_index,category,offered) VALUES($1,$2,$3,'qa-extra',999,1,999,0,'NORMAL',false)",
    [id, bus.id, seat.cooperative_id],
  );
  await expect(
    pool.query(
      'INSERT INTO bus_seat_type_assignments(seat_id,cooperative_id,seat_type_id,name,color,pricing_category) VALUES($1,$2,$3,$4,$5,$6)',
      [id, seat.cooperative_id, foreign.id, foreign.name, foreign.color, foreign.pricingCategory],
    ),
  ).rejects.toMatchObject({ code: '23503' });
});

test('down no pierde el nombre congelado aunque el catálogo vuelva a su nombre inicial', async () => {
  const normal = (await repository.list(actor.cooperative_id)).find(
    (t) => t.systemCode === 'NORMAL',
  );
  await management.update(normal.id, { name: 'Confort' }, actor);
  await buses.create(busRequest(fixtures.first));
  await management.update(normal.id, { name: 'Normal' }, actor);
  await rollbackBefore(pool, '1794410000000-cooperative-seat-types');
  const before = (await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows;
  expect(() => runMigration('down')).toThrow();
  expect((await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows).toEqual(before);
  expect((await pool.query('SELECT DISTINCT name FROM bus_seat_type_assignments')).rows).toEqual([
    { name: 'Confort' },
  ]);
});

// PR #163: C-07 y TENANTS-02 comparten una única transacción.
test('alta conjunta revierte cooperativa y tipos si falla la creación del administrador', async () => {
  const cooperativeRepository = new PgCooperativeRepository(pool, {
    initializeSeatTypes: initialize,
  });
  await expect(
    cooperativeRepository.createWithAdmin(
      { name: 'Conjunta incompleta', ruc: '1234567890123' },
      async (client, cooperativeId) => {
        expect(
          (await client.query('SELECT id FROM seat_types WHERE cooperative_id=$1', [cooperativeId]))
            .rows,
        ).toHaveLength(2);
        throw new Error('fallo de administrador');
      },
    ),
  ).rejects.toThrow('fallo de administrador');
  expect(
    (await pool.query("SELECT id FROM cooperatives WHERE ruc='1234567890123'")).rows,
  ).toHaveLength(0);
  expect((await pool.query('SELECT count(*)::int AS count FROM seat_types')).rows[0].count).toBe(4);
});

test('alta conjunta usa el mismo cliente para inicializador y administrador', async () => {
  let initializerClient;
  const cooperativeRepository = new PgCooperativeRepository(pool, {
    initializeSeatTypes: async (input) => {
      initializerClient = input.client;
      await initialize(input);
    },
  });
  const result = await cooperativeRepository.createWithAdmin(
    { name: 'Conjunta completa', ruc: '1234567890123' },
    async (client, cooperativeId) => {
      expect(client).toBe(initializerClient);
      const { rows } = await client.query(
        "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('joint@qa.invalid','hash-qa','COOPERATIVE_ADMIN',$1) RETURNING id",
        [cooperativeId],
      );
      return rows[0];
    },
  );
  expect(
    (await pool.query('SELECT id FROM seat_types WHERE cooperative_id=$1', [result.cooperative.id]))
      .rows,
  ).toHaveLength(2);
  expect(
    (await pool.query('SELECT id FROM users WHERE id=$1', [result.admin.id])).rows,
  ).toHaveLength(1);
});

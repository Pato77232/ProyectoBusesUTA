const http = require('node:http');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const Browser = require('../../helpers/session-browser');
const PASSWORD = 'calendario-ficticio-2030';
let pool, runtime, baseUrl, hash, owner, admin, sheetId, buses;

function generate(context) {
  const root = path.resolve(__dirname, '../../../..');
  const model = pathToFileURL(path.join(root, 'frontend/src/route-sheets/editor-model.js')).href;
  const generator = pathToFileURL(
    path.join(root, 'frontend/src/route-sheets/daily-programming.js'),
  ).href;
  const code = `import {readFileSync} from 'node:fs'; import {randomUUID} from 'node:crypto'; import {programmingBody} from ${JSON.stringify(model)}; import {createDailyProgramming} from ${JSON.stringify(generator)}; const context=JSON.parse(readFileSync(0,'utf8')); console.log(JSON.stringify(programmingBody(createDailyProgramming(context,randomUUID),context)));`;
  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      input: JSON.stringify(context),
      encoding: 'utf8',
    }),
  );
}
const endpoint = (suffix) => `/api/v1/route-sheets/${sheetId}/${suffix}`;
async function editor() {
  const response = await admin.request(endpoint('editor'));
  expect(response.status).toBe(200);
  return response.json();
}
async function clear() {
  assertTestDatabase();
  await pool.query('TRUNCATE cooperatives,users,auth_sessions CASCADE');
}
beforeAll(async () => {
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(PASSWORD);
  const probe = http.createServer();
  await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  runtime = await start({
    DATABASE_URL: assertTestDatabase(),
    PORT: String(port),
    JWT_SECRET: 'daily-rotation-test-only-secret-1234567890',
    NODE_ENV: 'test',
    BOOKING_EXPIRATION_ENABLED: 'false',
  });
  baseUrl = `http://127.0.0.1:${port}`;
});
afterAll(async () => {
  if (runtime) await runtime.stop();
  if (pool) {
    await clear();
    await pool.end();
  }
});
beforeEach(async () => {
  await clear();
  owner = (await fleetFixtures(pool)).first;
  buses = [];
  for (let i = 1; i <= 4; i++)
    buses.push(
      await new PgBusRepository(pool).create(
        busRequest({
          ...owner,
          data: { unitNumber: String(i), plate: `TST-100${i}`, vin: `DAILY-${i}` },
        }),
      ),
    );
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('daily@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, owner.cooperativeId],
  );
  admin = new Browser(baseUrl);
  await admin.login('daily@example.ec', PASSWORD);
  for (const [origin, destination, departure, arrival] of [
    ['Ambato', 'Quito', '07:00', '10:00'],
    ['Quito', 'Ambato', '13:00', '16:00'],
  ]) {
    const response = await admin.request('/api/v1/frequencies', 'POST', {
      bus_group_id: owner.busGroupId,
      origin,
      destination,
      departure_time: departure,
      arrival_time: arrival,
      ant_resolution_number: 'ANT-DIARIO-2030',
      segment_prices: [5],
      stops: [],
    });
    expect(response.status).toBe(201);
  }
  const created = await admin.request('/api/v1/route-sheets', 'POST', {
    busGroupId: owner.busGroupId,
    routeDate: '2030-01-01',
  });
  expect(created.status).toBe(201);
  sheetId = (await created.json()).routeSheet.id;
});

test('genera, guarda y recarga la tabla 4x4 exacta, sin registrar descansos como frecuencias', async () => {
  const body = generate(await editor());
  const ids = buses.map((b) => b.id);
  expect(body.programming.rotationCalendar.rows.map((r) => r.busIds)).toEqual([
    [ids[0], ids[3], ids[2], ids[1]],
    [ids[1], ids[0], ids[3], ids[2]],
    [ids[2], ids[1], ids[0], ids[3]],
    [ids[3], ids[2], ids[1], ids[0]],
  ]);
  const response = await admin.request(endpoint('programming'), 'PUT', body);
  const result = await response.json();
  expect({ status: response.status, error: result.error }).toEqual({ status: 200 });
  const loaded = await editor();
  expect(loaded.programming.programming.rotationCalendar).toEqual(
    body.programming.rotationCalendar,
  );
  expect(loaded.programming.programming.agendas.flatMap((a) => a.blocks)).toHaveLength(8);
  expect(loaded.programming.programming.requiredServices).toHaveLength(8);
  expect((await pool.query('SELECT count(*)::int AS n FROM frequencies')).rows[0].n).toBe(2);
});

test('confirma la definitiva, publica solo servicios comerciales y prohíbe editarla', async () => {
  const context = await editor();
  const body = generate(context);
  expect((await admin.request(endpoint('programming'), 'PUT', body)).status).toBe(200);
  expect(
    (
      await admin.request(endpoint('tariff'), 'PUT', {
        expectedRevision: 0,
        policy: {
          vipSurchargeBps: 0,
          minorDiscountBps: 5000,
          seniorDiscountBps: 5000,
          disabilityDiscountBps: 5000,
        },
        frequencies: context.frequencies.map((f) => ({
          frequencyId: f.id,
          prices: [{ fromPosition: 0, toPosition: 1, amountCents: 500 }],
        })),
      })
    ).status,
  ).toBe(200);
  const publication = await admin.request(endpoint('publish'), 'POST', {
    expectedRevision: 1,
    expectedProgrammingRevision: 1,
  });
  const result = await publication.json();
  expect({ status: publication.status, error: result.error }).toEqual({ status: 200 });
  expect(result.routeSheet.commercial.tripIds).toHaveLength(8);
  expect((await editor()).sheet.status).toBe('PUBLISHED');
  expect(
    (await admin.request(endpoint('programming'), 'PUT', { ...body, expectedRevision: 1 })).status,
  ).toBe(409);
  const search = await admin.request(
    '/api/v1/trips?origin=Ambato&destination=Quito&date=2030-01-01',
  );
  expect(search.status).toBe(200);
  const found = await search.json();
  expect(JSON.stringify(found)).toContain(result.routeSheet.commercial.tripIds[0]);
  const renewalResponse = await admin.request(endpoint('renewals'), 'POST', {
    expectedProgrammingRevision: 1,
    expectedTariffRevision: 1,
    requestKey: randomUUID(),
  });
  const renewal = await renewalResponse.json();
  expect({ status: renewalResponse.status, error: renewal.error }).toEqual({ status: 201 });
  const renewed = await admin.request(
    `/api/v1/route-sheets/${renewal.renewal.routeSheetId}/editor`,
  );
  const draft = await renewed.json();
  expect(draft.programming.programming.rotationCalendar).toEqual(body.programming.rotationCalendar);
  expect(draft.programming.programming.cycleStartDate).toBe('2030-01-05');
  expect((await pool.query('SELECT count(*)::int AS n FROM route_sheet_trips')).rows[0].n).toBe(8);
});

test('una salida nocturna del último día conserva su llegada real al día siguiente', async () => {
  await new PgBusRepository(pool).create(
    busRequest({ ...owner, data: { unitNumber: '5', plate: 'TST-1005', vin: 'DAILY-5' } }),
  );
  expect(
    (
      await admin.request('/api/v1/frequencies', 'POST', {
        bus_group_id: owner.busGroupId,
        origin: 'Ibarra',
        destination: 'Cuenca',
        departure_time: '23:00',
        arrival_time: '02:00',
        ant_resolution_number: 'ANT-NOCHE',
        segment_prices: [5],
        stops: [],
      })
    ).status,
  ).toBe(201);
  const context = await editor();
  expect((await admin.request(endpoint('programming'), 'PUT', generate(context))).status).toBe(200);
  expect(
    (
      await admin.request(endpoint('tariff'), 'PUT', {
        expectedRevision: 0,
        policy: {
          vipSurchargeBps: 0,
          minorDiscountBps: 0,
          seniorDiscountBps: 0,
          disabilityDiscountBps: 0,
        },
        frequencies: context.frequencies.map((f) => ({
          frequencyId: f.id,
          prices: [{ fromPosition: 0, toPosition: 1, amountCents: 500 }],
        })),
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await admin.request(endpoint('publish'), 'POST', {
        expectedRevision: 1,
        expectedProgrammingRevision: 1,
      })
    ).status,
  ).toBe(200);
  const found = await admin.request(
    '/api/v1/trips?origin=Ibarra&destination=Cuenca&date=2030-01-05',
  );
  expect(found.status).toBe(200);
  expect(JSON.stringify(await found.json())).toContain('2030-01-06T07:00:00.000Z');
});

test('rechaza repetidos y conserva el borrador anterior sin escritura parcial', async () => {
  const body = generate(await editor());
  expect((await admin.request(endpoint('programming'), 'PUT', body)).status).toBe(200);
  const broken = globalThis.structuredClone(body);
  broken.expectedRevision = 1;
  broken.programming.rotationCalendar.rows[1].busIds[0] =
    broken.programming.rotationCalendar.rows[0].busIds[0];
  expect((await admin.request(endpoint('programming'), 'PUT', broken)).status).toBe(409);
  expect((await editor()).programming.revision).toBe(1);
});

test('dos guardados con la misma revisión no se sobrescriben', async () => {
  const body = generate(await editor());
  const responses = await Promise.all([
    admin.request(endpoint('programming'), 'PUT', body),
    admin.request(endpoint('programming'), 'PUT', body),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
});

test('revalida buses activos y no permite omitir una frecuencia activa del grupo', async () => {
  const context = await editor();
  const body = generate(context);
  await pool.query("UPDATE buses SET status='INACTIVE' WHERE id=$1", [buses[0].id]);
  expect((await admin.request(endpoint('programming'), 'PUT', body)).status).toBe(409);
  expect((await editor()).programming.revision).toBe(0);
});

test('horarios se completan una vez, validan orden y no admiten otro tenant', async () => {
  const id = (await editor()).frequencies[0].id;
  expect(
    (
      await admin.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', {
        arrival_time: '11:00',
        stop_times: [],
      })
    ).status,
  ).toBe(409);
  await pool.query('UPDATE frequencies SET schedule=NULL WHERE id=$1', [id]);
  expect(
    (
      await admin.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', {
        arrival_time: '07:00',
        stop_times: [],
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await admin.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', {
        arrival_time: '10:00',
        stop_times: [],
      })
    ).status,
  ).toBe(200);
  const other = (
    await pool.query('SELECT id FROM cooperatives WHERE id<>$1 LIMIT 1', [owner.cooperativeId])
  ).rows[0].id;
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('other-daily@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, other],
  );
  const stranger = new Browser(baseUrl);
  await stranger.login('other-daily@example.ec', PASSWORD);
  expect((await stranger.request(endpoint('editor'))).status).toBe(404);
  expect(
    (await stranger.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', { arrival_time: '10:00' }))
      .status,
  ).toBe(404);
});

test('una frecuencia nueva obliga a regenerar y no guarda un catálogo incompleto', async () => {
  const body = generate(await editor());
  const created = await admin.request('/api/v1/frequencies', 'POST', {
    bus_group_id: owner.busGroupId,
    origin: 'Ambato',
    destination: 'Baños',
    departure_time: '09:00',
    arrival_time: '10:00',
    ant_resolution_number: 'ANT-EXTRA',
    stops: [],
    segment_prices: [1],
  });
  expect(created.status).toBe(201);
  const result = await admin.request(endpoint('programming'), 'PUT', body);
  expect(result.status).toBe(409);
  expect((await result.json()).error.code).toBe('ROUTE_ROTATION_CATALOG_CONFLICT');
  expect((await editor()).programming.revision).toBe(0);
});

test('la reversión protege horarios reales y es reversible sobre datos vacíos', async () => {
  expect(() => runMigration('down')).toThrow();
  expect((await editor()).frequencies.every((f) => f.schedule)).toBe(true);
  await clear();
  runMigration('down');
  expect(
    (
      await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name='frequencies' AND column_name='schedule'",
      )
    ).rows,
  ).toHaveLength(0);
  const legacyOwner = (await fleetFixtures(pool)).first;
  const before = (
    await pool.query(
      "INSERT INTO frequencies(cooperative_id,bus_group_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,'Ambato','Quito','08:00','ANT-HISTORICO') RETURNING *",
      [legacyOwner.cooperativeId, legacyOwner.busGroupId],
    )
  ).rows[0];
  runMigration();
  expect(
    (
      await pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name='frequencies' AND column_name='schedule'",
      )
    ).rows,
  ).toHaveLength(1);
  const { schedule, ...preserved } = (
    await pool.query('SELECT * FROM frequencies WHERE id=$1', [before.id])
  ).rows[0];
  expect(schedule).toBeNull();
  expect(preserved).toEqual(before);
});

test('los horarios exigen rol de cooperativa y protección CSRF', async () => {
  const id = (await editor()).frequencies[0].id;
  const input = { arrival_time: '10:00', stop_times: [] };
  expect(
    (await new Browser(baseUrl).request(`/api/v1/frequencies/${id}/schedule`, 'PUT', input)).status,
  ).toBe(401);
  expect(
    (await admin.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', input, 'token-invalido'))
      .status,
  ).toBe(403);
  await pool.query(
    "INSERT INTO users(email,password_hash,role) VALUES('customer-calendar@example.ec',$1,'CUSTOMER')",
    [hash],
  );
  const customer = new Browser(baseUrl);
  await customer.login('customer-calendar@example.ec', PASSWORD);
  expect((await customer.request(`/api/v1/frequencies/${id}/schedule`, 'PUT', input)).status).toBe(
    403,
  );
});

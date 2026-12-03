// CRF-000043 (C-05): una frecuencia por bus y día en el calendario de la hoja de ruta.
const http = require('node:http');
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
const PASSWORD = 'una-frecuencia-por-dia-2030';
const MIGRATION = '1794580000000-route-rotation-bus-day';
const LOCAL_OFFSET_MS = -5 * 60 * 60 * 1000;
let pool, runtime, baseUrl, hash, owner, admin, sheetId;

const localDate = (instant) =>
  new Date(Date.parse(instant) + LOCAL_OFFSET_MS).toISOString().slice(0, 10);
const endpoint = (suffix) => `/api/v1/route-sheets/${sheetId}/${suffix}`;

// Genera el cuerpo con el código real del editor. Con `swaps`, carga la hoja guardada como lo
// hace la pantalla (readEditor + programModel) y aplica los intercambios de celdas.
function generate(raw, swaps) {
  const root = path.resolve(__dirname, '../../../..');
  const url = (file) =>
    JSON.stringify(pathToFileURL(path.join(root, 'frontend/src/route-sheets', file)).href);
  const code = `import {readFileSync} from 'node:fs'; import {randomUUID} from 'node:crypto';
    import {programmingBody, readEditor, programModel} from ${url('editor-model.js')};
    import {createDailyProgramming} from ${url('daily-programming.js')};
    import {swapCalendarBus} from ${url('calendar-cell-swap.js')};
    const {raw, swaps, sheetId, tenant} = JSON.parse(readFileSync(0, 'utf8'));
    if (!swaps) {
      console.log(JSON.stringify(programmingBody(createDailyProgramming(raw, randomUUID), raw)));
    } else {
      const context = readEditor(raw, sheetId, tenant);
      let model = programModel(context);
      for (const swap of swaps) {
        const unit = model.rotationCalendar.rows[swap.fromRow].busIds[swap.day];
        const rotationCalendar = swapCalendarBus(model.rotationCalendar, { row: swap.row, day: swap.day, unit });
        model = createDailyProgramming(context, randomUUID, { ...model, rotationCalendar });
      }
      console.log(JSON.stringify(programmingBody(model, context)));
    }`;
  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      input: JSON.stringify({ raw, swaps, sheetId, tenant: owner.cooperativeId }),
      encoding: 'utf8',
    }),
  );
}
async function editor() {
  const response = await admin.request(endpoint('editor'));
  expect(response.status).toBe(200);
  return response.json();
}
async function save(body) {
  const response = await admin.request(endpoint('programming'), 'PUT', body);
  return { status: response.status, body: await response.json() };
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
    JWT_SECRET: 'bus-day-rule-test-only-secret-1234567890',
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
  for (let i = 1; i <= 4; i++)
    await new PgBusRepository(pool).create(
      busRequest({
        ...owner,
        data: { unitNumber: String(i), plate: `BDR-100${i}`, vin: `BUS-DAY-${i}` },
      }),
    );
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('c05@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, owner.cooperativeId],
  );
  admin = new Browser(baseUrl);
  await admin.login('c05@example.ec', PASSWORD);
  for (const [origin, destination, departure, arrival] of [
    ['Ambato', 'Quito', '07:00', '10:00'],
    ['Quito', 'Ambato', '23:00', '02:00'],
  ]) {
    const response = await admin.request('/api/v1/frequencies', 'POST', {
      bus_group_id: owner.busGroupId,
      origin,
      destination,
      departure_time: departure,
      arrival_time: arrival,
      ant_resolution_number: 'ANT-C05-2030',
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

test('criterio 1: no guarda un bus con dos frecuencias el mismo día y responde el motivo', async () => {
  const body = generate(await editor());
  const agendas = body.programming.agendas;
  const withService = (a) => a.activities.find((v) => localDate(v.departureAt) === '2030-01-01');
  const [first, second] = agendas.filter(withService);
  const moved = withService(second);
  second.activities = second.activities.filter((v) => v !== moved);
  first.activities.push({ ...moved, id: moved.id });
  const result = await save(body);
  expect(result.status).toBe(409);
  expect(result.body.error.code).toBe('ROUTE_BUS_DAY_CONFLICT');
  expect(result.body.error.message).toBe(
    'Un bus solo puede cubrir una frecuencia por día: el 2030-01-01 tendría salidas a las 07:00 y a las 23:00. Intercambia la unidad con otra celda de ese día.',
  );
  expect((await editor()).programming.revision).toBe(0);
});

test('criterio 2: la salida nocturna se guarda en la fecha de su salida y llega al día siguiente', async () => {
  const body = generate(await editor());
  expect((await save(body)).status).toBe(200);
  const loaded = (await editor()).programming.programming;
  const nights = loaded.agendas
    .flatMap((a) => a.activities)
    .filter((v) => new Date(v.departureAt).getUTCHours() === 4);
  expect(nights).toHaveLength(4);
  expect(nights.map((v) => localDate(v.departureAt)).sort()).toEqual([
    '2030-01-01',
    '2030-01-02',
    '2030-01-03',
    '2030-01-04',
  ]);
  for (const night of nights)
    expect(localDate(night.arrivalAt) > localDate(night.departureAt)).toBe(true);
});

test('criterios 3 y 4: intercambia dos unidades antes de validar y revalida la regla al guardar', async () => {
  const context = await editor();
  expect((await save(generate(context))).status).toBe(200);
  const reloaded = await editor();
  const before = reloaded.programming.programming.rotationCalendar.rows;
  // C-03 exige que cada unidad pase una vez por cada fila del ciclo: el intercambio del día 2
  // se compensa con el de las mismas dos unidades el día 4.
  const swapped = generate(reloaded, [
    { row: 0, fromRow: 2, day: 1 },
    { row: 0, fromRow: 2, day: 3 },
  ]);
  const result = await save(swapped);
  expect({ status: result.status, error: result.body.error }).toEqual({ status: 200 });
  const after = (await editor()).programming.programming.rotationCalendar.rows;
  expect(after[0].busIds[1]).toBe(before[2].busIds[1]);
  expect(after[2].busIds[1]).toBe(before[0].busIds[1]);
  for (let day = 0; day < 4; day++) expect(new Set(after.map((r) => r.busIds[day])).size).toBe(4);
  const log = await pool.query(
    "SELECT new_value FROM route_sheet_modification_logs WHERE route_sheet_id=$1 AND action='PROGRAMMING_SAVE' ORDER BY created_at DESC LIMIT 1",
    [sheetId],
  );
  expect(log.rows[0].new_value.busChanges).toHaveLength(4);
});

test('la base de datos respalda la regla aunque se escriba sin pasar por el dominio', async () => {
  expect((await save(generate(await editor()))).status).toBe(200);
  const { rows } = await pool.query(
    `SELECT id, bus_id FROM route_sheet_assignments
     WHERE route_sheet_id=$1 AND (departure_at AT TIME ZONE 'America/Guayaquil')::date='2030-01-01'
     ORDER BY departure_at`,
    [sheetId],
  );
  expect(rows).toHaveLength(2);
  // Igual que el repositorio: escritura de programación habilitada dentro de una transacción.
  async function write(changes) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('busesuta.programming_write','on',true)");
      for (const [busId, id] of changes)
        await client.query('UPDATE route_sheet_assignments SET bus_id=$1 WHERE id=$2', [busId, id]);
      return await client.query('COMMIT').then(
        () => null,
        (error) => ({ code: error.code, constraint: error.constraint, message: error.message }),
      );
    } finally {
      await client.query('ROLLBACK').catch(() => {});
      client.release();
    }
  }
  expect(await write([[rows[0].bus_id, rows[1].id]])).toEqual({
    code: '23505',
    constraint: 'route_rotation_bus_day_unique',
    message: 'Un bus solo puede cubrir una frecuencia por día.',
  });
  // Un intercambio de dos filas se valida al confirmar la transacción completa.
  expect(
    await write([
      [rows[1].bus_id, rows[0].id],
      [rows[0].bus_id, rows[1].id],
    ]),
  ).toBeNull();
});
test('el calendario no se puede guardar como programación manual para evitar la regla', async () => {
  const body = generate(await editor());
  expect((await save(body)).status).toBe(200);
  const manual = globalThis.structuredClone(body);
  manual.expectedRevision = 1;
  delete manual.programming.rotationCalendar;
  const result = await save(manual);
  expect(result.status).toBe(409);
  expect(result.body.error.code).toBe('ROUTE_ROTATION_MODE_REQUIRED');
  expect((await editor()).programming.revision).toBe(1);
  // Tampoco por la vía antigua de asignaciones sueltas.
  const { rows } = await pool.query('SELECT id FROM frequencies ORDER BY departure_time LIMIT 1');
  const legacy = await admin.request(endpoint('assignments'), 'POST', {
    busId: body.programming.agendas[0].busId,
    frequencyId: rows[0].id,
  });
  expect(legacy.status).toBe(409);
  expect((await legacy.json()).error.code).toBe('ROUTE_PROGRAMMING_LEGACY_OPERATION');
  // Ni escribiendo en la base: el calendario no puede quitarse.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('busesuta.programming_write','on',true)");
    await expect(
      client.query(
        'UPDATE route_sheet_programmings SET rotation_calendar=NULL WHERE route_sheet_id=$1',
        [sheetId],
      ),
    ).rejects.toMatchObject({ code: '23514', constraint: 'route_rotation_calendar_kept' });
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

test('confirmar la definitiva vuelve a comprobar la regla en el backend', async () => {
  const context = await editor();
  expect((await save(generate(context))).status).toBe(200);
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
  // Simula datos dañados por fuera de la aplicación: un bus con dos salidas el 2030-01-01.
  const { rows } = await pool.query(
    `SELECT id, bus_id FROM route_sheet_assignments
     WHERE route_sheet_id=$1 AND (departure_at AT TIME ZONE 'America/Guayaquil')::date='2030-01-01'`,
    [sheetId],
  );
  const client = await pool.connect();
  try {
    await client.query(
      'ALTER TABLE route_sheet_assignments DISABLE TRIGGER route_rotation_bus_day_unique',
    );
    await client.query('BEGIN');
    await client.query("SELECT set_config('busesuta.programming_write','on',true)");
    await client.query('UPDATE route_sheet_assignments SET bus_id=$1 WHERE id=$2', [
      rows[0].bus_id,
      rows[1].id,
    ]);
    await client.query('COMMIT');
  } finally {
    await client.query(
      'ALTER TABLE route_sheet_assignments ENABLE TRIGGER route_rotation_bus_day_unique',
    );
    client.release();
  }
  const publication = await admin.request(endpoint('publish'), 'POST', {
    expectedRevision: 1,
    expectedProgrammingRevision: 1,
  });
  expect(publication.status).toBe(409);
  expect((await publication.json()).error.code).toBe('ROUTE_BUS_DAY_CONFLICT');
  expect((await editor()).sheet.status).toBe('DRAFT');
});
test('la migración se revierte sin tocar las hojas y se vuelve a aplicar', async () => {
  expect((await save(generate(await editor()))).status).toBe(200);
  const count = async () =>
    (await pool.query('SELECT count(*)::int AS n FROM route_sheet_assignments')).rows[0].n;
  const before = await count();
  const trigger = async () =>
    (
      await pool.query(
        "SELECT count(*)::int AS n FROM pg_trigger WHERE tgname IN ('route_rotation_bus_day_unique','route_rotation_calendar_kept')",
      )
    ).rows[0].n;
  const migration = require(`../../../migrations/${MIGRATION}`);
  const run = async (step) => {
    const pending = [];
    step({ sql: (text) => pending.push(pool.query(text)) });
    await Promise.all(pending);
  };
  await run(migration.down);
  expect(await trigger()).toBe(0);
  expect(await count()).toBe(before);
  await run(migration.up);
  expect(await trigger()).toBe(2);
});

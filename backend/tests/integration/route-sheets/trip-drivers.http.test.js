// CRF-000030 T1c/T2/T3: asignación de chofer por viaje e inicio y fin, con PostgreSQL real.
const http = require('node:http');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../../helpers/database');
const { rollbackBefore } = require('../../helpers/migration-target');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const makeFixture = require('../../helpers/route-programming');
const Browser = require('../../helpers/session-browser');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const PgTripOperationRepository = require('../../../src/modules/route-sheets/infrastructure/repositories/pg-trip-operation-repository');
const operateDriverTrips = require('../../../src/modules/route-sheets/application/use-cases/operate-driver-trips.use-case');
const manageTripDrivers = require('../../../src/modules/route-sheets/application/use-cases/manage-trip-drivers.use-case');

const PASSWORD = 'clave-chofer-viaje-ficticia-2030';
const DATE = '2030-01-01';
const THIS_MIGRATION = '1794590000000-trip-driver-operations';
// Primer viaje del fixture: Ambato 07:00 → Latacunga 08:00 (UTC-5).
const FIRST_DEPARTURE = Date.parse(`${DATE}T07:00:00-05:00`);
const MINUTE = 60 * 1000;
let pool, running, baseUrl, hash, owner, other;
let admin, otherAdmin, clerk, driver, secondDriver;
let sheetId, tripIds, driverIds, foreignDriverId, clerkId;

async function clear() {
  assertTestDatabase();
  await pool.query('TRUNCATE route_sheet_trip_drivers, route_sheet_trip_operations');
  await pool.query('TRUNCATE cooperatives,users,auth_sessions CASCADE');
}

async function insertFrequencies(fixture) {
  for (const f of fixture.frequencies)
    await pool.query(
      'INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number,bus_group_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [
        f.id,
        owner.cooperativeId,
        f.origin,
        f.destination,
        f.departureTime,
        f.antResolutionNumber,
        owner.busGroupId,
      ],
    );
}

async function publishSheet(busId) {
  const fixture = makeFixture({ ...owner, busId, date: DATE });
  await insertFrequencies(fixture);
  const created = await admin.request('/api/v1/route-sheets', 'POST', {
    busGroupId: owner.busGroupId,
    routeDate: DATE,
  });
  expect(created.status).toBe(201);
  const id = (await created.json()).routeSheet.id;
  const endpoint = `/api/v1/route-sheets/${id}`;
  expect((await admin.request(endpoint + '/programming', 'PUT', fixture.body)).status).toBe(200);
  const tariff = await admin.request(endpoint + '/tariff', 'PUT', {
    expectedRevision: 0,
    policy: {
      vipSurchargeBps: 0,
      minorDiscountBps: 5000,
      seniorDiscountBps: 5000,
      disabilityDiscountBps: 5000,
    },
    frequencies: fixture.frequencies.map((f) => ({
      frequencyId: f.id,
      prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
    })),
  });
  expect(tariff.status).toBe(200);
  const published = await admin.request(endpoint + '/publish', 'POST', {});
  expect(published.status).toBe(200);
  return { id, tripIds: (await published.json()).routeSheet.commercial.tripIds };
}

async function insertUser(email, role, cooperativeId) {
  return (
    await pool.query(
      'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4) RETURNING id',
      [email, hash, role, cooperativeId],
    )
  ).rows[0].id;
}

async function signIn(email) {
  const browser = new Browser(baseUrl);
  await browser.login(email, PASSWORD);
  return browser;
}

const driverPath = (tripId) => `/api/v1/route-sheets/${sheetId}/trips/${tripId}/driver`;
const assign = (tripId, driverId, browser = admin) =>
  browser.request(driverPath(tripId), 'PUT', { driverId });
const errorCode = async (response) => (await response.json()).error.code;
const operations = (now) =>
  operateDriverTrips({
    tripOperationRepository: new PgTripOperationRepository(pool),
    now: () => new Date(now),
  });
const identity = (tripId, driverId = driverIds[0]) => ({
  tripId,
  cooperativeId: owner.cooperativeId,
  driverId,
});

beforeAll(async () => {
  assertTestDatabase();
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(PASSWORD);
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  running = await start({
    PORT: String(port),
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'chofer-viaje-qa-secret-abc-1234567890',
    NODE_ENV: 'test',
    BOOKING_EXPIRATION_ENABLED: 'false',
  });
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (running) await running.stop();
  if (pool) {
    // Las reversiones de otras suites exigen que no queden choferes ni operaciones.
    await clear();
    await pool.end();
  }
});

beforeEach(async () => {
  await clear();
  ({ first: owner, second: other } = await fleetFixtures(pool));
  const busId = (await new PgBusRepository(pool).create(busRequest({ ...owner }))).id;
  await insertUser('viaje-admin@example.ec', 'COOPERATIVE_ADMIN', owner.cooperativeId);
  await insertUser('viaje-otro@example.ec', 'COOPERATIVE_ADMIN', other.cooperativeId);
  clerkId = await insertUser('viaje-oficinista@example.ec', 'CLERK', owner.cooperativeId);
  driverIds = [
    await insertUser('viaje-chofer@example.ec', 'DRIVER', owner.cooperativeId),
    await insertUser('viaje-chofer2@example.ec', 'DRIVER', owner.cooperativeId),
  ];
  foreignDriverId = await insertUser('viaje-ajeno@example.ec', 'DRIVER', other.cooperativeId);
  admin = await signIn('viaje-admin@example.ec');
  otherAdmin = await signIn('viaje-otro@example.ec');
  clerk = await signIn('viaje-oficinista@example.ec');
  driver = await signIn('viaje-chofer@example.ec');
  secondDriver = await signIn('viaje-chofer2@example.ec');
  ({ id: sheetId, tripIds } = await publishSheet(busId));
});

test('el administrador asigna un chofer a cada viaje y el chofer ve solo los suyos', async () => {
  const listed = await admin.request(`/api/v1/route-sheets/${sheetId}/drivers`);
  expect(listed.status).toBe(200);
  const before = await listed.json();
  expect(before.trips.map((t) => t.id)).toEqual(tripIds);
  expect(before.trips[0]).toMatchObject({
    origin: 'Ambato',
    destination: 'Latacunga',
    plate: expect.any(String),
    driverId: null,
    status: 'SCHEDULED',
  });
  expect(before.drivers.map((d) => d.email)).toEqual([
    'viaje-chofer2@example.ec',
    'viaje-chofer@example.ec',
  ]);

  const assigned = await assign(tripIds[0], driverIds[0]);
  expect(assigned.status).toBe(200);
  expect((await assigned.json()).trip).toMatchObject({
    id: tripIds[0],
    driverId: driverIds[0],
    driverEmail: 'viaje-chofer@example.ec',
  });
  expect((await assign(tripIds[1], driverIds[1])).status).toBe(200);
  // Reasignar antes del inicio reemplaza al chofer anterior.
  expect((await assign(tripIds[2], driverIds[1])).status).toBe(200);
  expect((await assign(tripIds[2], driverIds[0])).status).toBe(200);

  const own = await (await driver.request('/api/v1/route-sheets/driver/trips')).json();
  expect(own.trips.map((t) => t.id)).toEqual([tripIds[0], tripIds[2]]);
  const second = await (await secondDriver.request('/api/v1/route-sheets/driver/trips')).json();
  expect(second.trips.map((t) => t.id)).toEqual([tripIds[1]]);

  expect((await admin.request(driverPath(tripIds[2]), 'DELETE')).status).toBe(204);
  const after = await (await driver.request('/api/v1/route-sheets/driver/trips')).json();
  expect(after.trips.map((t) => t.id)).toEqual([tripIds[0]]);
});

test('solo se asignan choferes de la propia cooperativa a viajes propios', async () => {
  for (const driverId of [foreignDriverId, clerkId, 'no-uuid']) {
    const response = await assign(tripIds[0], driverId);
    expect(response.status).toBe(404);
    expect(await errorCode(response)).toBe('DRIVER_NOT_FOUND');
  }
  const foreign = await assign(tripIds[0], driverIds[0], otherAdmin);
  expect(foreign.status).toBe(404);
  expect(await errorCode(foreign)).toBe('TRIP_NOT_FOUND');
  const foreignList = await otherAdmin.request(`/api/v1/route-sheets/${sheetId}/drivers`);
  expect((await foreignList.json()).trips).toEqual([]);
  expect((await pool.query('SELECT count(*)::int n FROM route_sheet_trip_drivers')).rows[0].n).toBe(
    0,
  );
});

test('el oficinista y el chofer no asignan; el administrador y el oficinista no operan viajes', async () => {
  for (const browser of [clerk, driver]) {
    expect((await assign(tripIds[0], driverIds[0], browser)).status).toBe(403);
    expect((await browser.request(`/api/v1/route-sheets/${sheetId}/drivers`)).status).toBe(403);
  }
  for (const browser of [admin, clerk]) {
    expect((await browser.request('/api/v1/route-sheets/driver/trips')).status).toBe(403);
    expect(
      (await browser.request(`/api/v1/route-sheets/driver/trips/${tripIds[0]}/start`, 'POST'))
        .status,
    ).toBe(403);
  }
  // El chofer tampoco obtiene las rutas existentes de la hoja de ruta.
  expect((await driver.request('/api/v1/route-sheets')).status).toBe(403);
  expect((await new Browser(baseUrl).request('/api/v1/route-sheets/driver/trips')).status).toBe(
    401,
  );
});

test('el chofer no inicia un viaje ajeno ni fuera de la ventana de salida', async () => {
  await assign(tripIds[0], driverIds[0]);
  const foreign = await secondDriver.request(
    `/api/v1/route-sheets/driver/trips/${tripIds[0]}/start`,
    'POST',
  );
  expect(foreign.status).toBe(404);
  expect(await errorCode(foreign)).toBe('TRIP_NOT_FOUND');
  // Los viajes de prueba salen en 2030: todavía no se pueden iniciar.
  const early = await driver.request(
    `/api/v1/route-sheets/driver/trips/${tripIds[0]}/start`,
    'POST',
  );
  expect(early.status).toBe(409);
  expect(await errorCode(early)).toBe('TRIP_START_TOO_EARLY');
  const finish = await driver.request(
    `/api/v1/route-sheets/driver/trips/${tripIds[0]}/finish`,
    'POST',
  );
  expect(finish.status).toBe(409);
  expect(await errorCode(finish)).toBe('TRIP_NOT_STARTED');
  expect(
    (await pool.query('SELECT count(*)::int n FROM route_sheet_trip_operations')).rows[0].n,
  ).toBe(0);
});

test('inicia dentro de la ventana, bloquea la reasignación y finaliza una sola vez', async () => {
  await assign(tripIds[0], driverIds[0]);
  const startAt = FIRST_DEPARTURE - 30 * MINUTE;
  const startedTrip = await operations(startAt).start(identity(tripIds[0]));
  expect(startedTrip).toMatchObject({
    status: 'IN_PROGRESS',
    operation: { startedAt: new Date(startAt).toISOString(), finishedAt: null },
  });
  await expect(operations(startAt).start(identity(tripIds[0]))).rejects.toMatchObject({
    code: 'TRIP_ALREADY_STARTED',
  });
  const admins = manageTripDrivers({
    tripOperationRepository: new PgTripOperationRepository(pool),
    now: () => new Date(startAt),
  });
  await expect(
    admins.assign({
      tripId: tripIds[0],
      cooperativeId: owner.cooperativeId,
      assignedBy: driverIds[0],
      body: { driverId: driverIds[1] },
    }),
  ).rejects.toMatchObject({ code: 'TRIP_ALREADY_STARTED' });
  await expect(
    admins.unassign({ tripId: tripIds[0], cooperativeId: owner.cooperativeId }),
  ).rejects.toMatchObject({ code: 'TRIP_ALREADY_STARTED' });

  const finishAt = FIRST_DEPARTURE + 70 * MINUTE;
  const finished = await operations(finishAt).finish(identity(tripIds[0]));
  expect(finished).toMatchObject({
    status: 'FINISHED',
    operation: { finishedAt: new Date(finishAt).toISOString() },
  });
  await expect(operations(finishAt).finish(identity(tripIds[0]))).rejects.toMatchObject({
    code: 'TRIP_ALREADY_FINISHED',
  });
  const own = await (await driver.request('/api/v1/route-sheets/driver/trips')).json();
  expect(own.trips[0]).toMatchObject({ id: tripIds[0], status: 'FINISHED' });
});

test('la base rechaza un fin anterior al inicio', async () => {
  await assign(tripIds[0], driverIds[0]);
  await operations(FIRST_DEPARTURE).start(identity(tripIds[0]));
  await expect(
    pool.query(
      "UPDATE route_sheet_trip_operations SET finished_at=started_at - interval '1 minute'",
    ),
  ).rejects.toMatchObject({ code: '23514' });
});

test('la migración no se revierte con operaciones y se revierte y reaplica sin ellas', async () => {
  await assign(tripIds[0], driverIds[0]);
  await rollbackBefore(pool, THIS_MIGRATION);
  expect(() => runMigration('down')).toThrow();
  expect((await pool.query('SELECT count(*)::int n FROM route_sheet_trip_drivers')).rows[0].n).toBe(
    1,
  );
  await pool.query('TRUNCATE route_sheet_trip_drivers');
  runMigration('down');
  expect(
    (await pool.query("SELECT to_regclass('route_sheet_trip_drivers') AS t")).rows[0].t,
  ).toBeNull();
  runMigration('up');
  expect((await assign(tripIds[0], driverIds[0])).status).toBe(200);
});

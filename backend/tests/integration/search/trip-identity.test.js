// CRF-000062: identidad de la cooperativa en la búsqueda pública con servidor y PostgreSQL reales.
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const makeFixture = require('../../helpers/route-programming');
const Browser = require('../../helpers/session-browser');

const PASSWORD = 'identidad-cooperativa-ficticia-2030';
const SEARCH = '/api/v1/trips?origin=Salcedo&destination=Latacunga&date=2030-01-01';
const PHOTO_BYTES = Buffer.alloc(100, 7);
const LOGO_BYTES = Buffer.from('logo-png-de-prueba');
let pool, running, hash, baseUrl, storageRoot, owner, bus, tripId;

async function clear() {
  assertTestDatabase();
  await pool.query(
    'TRUNCATE booking_guest_access_tokens,booking_proof_receipt_results,booking_seat_allocations,bookings,booking_trip_locks',
  );
  await pool.query('TRUNCATE cooperatives,users,auth_sessions CASCADE');
}

async function storePhoto(request) {
  const [photo] = request.photos;
  const directory = path.join(storageRoot, 'buses', request.id, 'photos');
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, photo.fileKey), PHOTO_BYTES);
}

async function publishTrip(admin, fixture) {
  for (const frequency of fixture.frequencies)
    await pool.query(
      'INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number,bus_group_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [
        frequency.id,
        owner.cooperativeId,
        frequency.origin,
        frequency.destination,
        frequency.departureTime,
        frequency.antResolutionNumber,
        owner.busGroupId,
      ],
    );
  await pool.query(
    "INSERT INTO frequency_stops(frequency_id,position,place) VALUES($1,0,'Salcedo')",
    [fixture.frequencies[0].id],
  );
  fixture.body.programming.agendas[0].activities[0].points = [
    { position: 0, departureAt: '2030-01-01T07:00:00-05:00' },
    {
      position: 1,
      arrivalAt: '2030-01-01T07:25:00-05:00',
      departureAt: '2030-01-01T07:30:00-05:00',
    },
    { position: 2, arrivalAt: '2030-01-01T08:00:00-05:00' },
  ];
  const created = await admin.request('/api/v1/route-sheets', 'POST', {
    busGroupId: owner.busGroupId,
    routeDate: '2030-01-01',
  });
  expect(created.status).toBe(201);
  const endpoint = `/api/v1/route-sheets/${(await created.json()).routeSheet.id}`;
  expect((await admin.request(endpoint + '/programming', 'PUT', fixture.body)).status).toBe(200);
  const tariff = await admin.request(endpoint + '/tariff', 'PUT', {
    expectedRevision: 0,
    policy: {
      vipSurchargeBps: 2500,
      minorDiscountBps: 5000,
      seniorDiscountBps: 5000,
      disabilityDiscountBps: 5000,
    },
    frequencies: fixture.frequencies.map((f, index) => ({
      frequencyId: f.id,
      prices:
        index === 0
          ? [
              { fromPosition: 0, toPosition: 1, amountCents: 200 },
              { fromPosition: 0, toPosition: 2, amountCents: 450 },
              { fromPosition: 1, toPosition: 2, amountCents: 250 },
            ]
          : [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
    })),
  });
  expect(tariff.status).toBe(200);
  const published = await admin.request(endpoint + '/publish', 'POST', {});
  expect(published.status).toBe(200);
  return (await published.json()).routeSheet.commercial.tripIds[0];
}

async function search() {
  const response = await new Browser(baseUrl).request(SEARCH);
  expect(response.status).toBe(200);
  return (await response.json()).trips.find((trip) => trip.tripId === tripId);
}

beforeAll(async () => {
  assertTestDatabase();
  runMigration();
  pool = testPool();
  hash = await (await createHasher()).hash(PASSWORD);
  storageRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'crf-000062-'));
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  running = await start({
    PORT: String(port),
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'identidad-cooperativa-qa-secret-1234567890',
    NODE_ENV: 'test',
    BOOKING_EXPIRATION_ENABLED: 'false',
    BUS_PHOTO_STORAGE_DIR: storageRoot,
  });
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (running) await running.stop();
  if (pool) {
    await clear();
    await pool.end();
  }
  if (storageRoot) await fs.rm(storageRoot, { recursive: true, force: true });
});

beforeEach(async () => {
  await clear();
  owner = (await fleetFixtures(pool)).first;
  const request = busRequest(owner);
  bus = await new PgBusRepository(pool).create(request);
  await storePhoto(request);
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('identity-admin@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, owner.cooperativeId],
  );
  const admin = new Browser(baseUrl);
  await admin.login('identity-admin@example.ec', PASSWORD);
  tripId = await publishTrip(admin, makeFixture({ ...owner, busId: bus.id, date: '2030-01-01' }));
});

test('cada resultado trae el nombre de la cooperativa y la foto del bus, servida sin sesión', async () => {
  const trip = await search();
  expect(trip.cooperativeName).toBe('Flota A');
  expect(trip.image).toEqual({
    kind: 'BUS_PHOTO',
    url: `/api/v1/trips/${tripId}/bus-photo?fromPosition=1&toPosition=2`,
  });
  expect(trip).not.toHaveProperty('busId');
  const photo = await new Browser(baseUrl).request(trip.image.url);
  expect(photo.status).toBe(200);
  expect(photo.headers.get('content-type')).toBe('image/jpeg');
  expect(photo.headers.get('x-content-type-options')).toBe('nosniff');
  expect(Buffer.from(await photo.arrayBuffer())).toEqual(PHOTO_BYTES);
});

test('si el bus no tiene fotos se muestra el logo de la cooperativa, y sin logo no hay imagen', async () => {
  await pool.query('DELETE FROM bus_photos WHERE bus_id=$1', [bus.id]);
  expect((await search()).image).toBeNull();
  await pool.query(
    "INSERT INTO cooperative_logos(cooperative_id,content_type,size,bytes) VALUES($1,'image/png',$2,$3)",
    [owner.cooperativeId, LOGO_BYTES.length, LOGO_BYTES],
  );
  const trip = await search();
  expect(trip.image).toEqual({
    kind: 'COOPERATIVE_LOGO',
    url: `/api/v1/trips/${tripId}/cooperative-logo?fromPosition=1&toPosition=2`,
  });
  const logo = await new Browser(baseUrl).request(trip.image.url);
  expect(logo.status).toBe(200);
  expect(logo.headers.get('content-type')).toBe('image/png');
  expect(Buffer.from(await logo.arrayBuffer())).toEqual(LOGO_BYTES);
});

test('no entrega imágenes de viajes inexistentes ni de tramos fuera del recorrido', async () => {
  const visitor = new Browser(baseUrl);
  const unknown = await visitor.request(
    '/api/v1/trips/00000000-0000-4000-8000-000000000000/bus-photo?fromPosition=1&toPosition=2',
  );
  expect(unknown.status).toBe(404);
  expect((await unknown.json()).error.code).toBe('TRIP_IMAGE_NOT_FOUND');
  const outside = await visitor.request(
    `/api/v1/trips/${tripId}/bus-photo?fromPosition=1&toPosition=9`,
  );
  expect(outside.status).toBe(404);
});

// CRF-000064: detalle público del bus, consultado al desplegar «Mostrar más».
test('entrega sin sesión los datos públicos del bus del viaje, sin placa ni VIN', async () => {
  const visitor = new Browser(baseUrl);
  const response = await visitor.request(`/api/v1/trips/${tripId}/bus?fromPosition=1&toPosition=2`);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const { bus: detail } = await response.json();
  expect(detail).toEqual({
    unitNumber: 1,
    bodyworkBrand: 'Marca de prueba',
    chassisOption: null,
    color: 'Azul',
    capacity: expect.any(Number),
    seatLayout: {
      name: expect.any(String),
      arrangement: expect.any(String),
      decks: expect.any(Number),
    },
  });
  expect(detail.capacity).toBeGreaterThan(0);
  expect(JSON.stringify(detail)).not.toMatch(/TBM|VIN0013|0013/i);
  const unknown = await visitor.request(
    '/api/v1/trips/00000000-0000-4000-8000-000000000000/bus?fromPosition=1&toPosition=2',
  );
  expect(unknown.status).toBe(404);
  expect((await unknown.json()).error.code).toBe('TRIP_BUS_NOT_FOUND');
  const outside = await visitor.request(`/api/v1/trips/${tripId}/bus?fromPosition=1&toPosition=9`);
  expect(outside.status).toBe(404);
});

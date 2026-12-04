// CRF-000030 T4 a T7 con el servidor real: abordaje del chofer, hoja de pasajeros, venta a bordo y reporte.
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const PgBookingSaleConfirmer = require('../../../src/modules/bookings/infrastructure/pg-booking-sale-confirmer');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const PgTripOperationRepository = require('../../../src/modules/route-sheets/infrastructure/repositories/pg-trip-operation-repository');
const operateDriverTrips = require('../../../src/modules/route-sheets/application/use-cases/operate-driver-trips.use-case');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const { soldRowWithTrip } = require('../../helpers/sold-booking-ticket-trip');
const makeFixture = require('../../helpers/route-programming');
const Browser = require('../../helpers/session-browser');

const PASSWORD = 'clave-abordaje-chofer-ficticia-2030';
const DATE = '2030-01-01';
const BOOKING = 'venta-abordaje-chofer';
const BOARDINGS = '/api/v1/tickets/boardings';
// Primer viaje del fixture: Ambato 07:00 → Latacunga 08:00 (UTC-5).
const FIRST_DEPARTURE = Date.parse(`${DATE}T07:00:00-05:00`);
const MINUTE = 60 * 1000;
let pool, running, baseUrl, hash, owner, admin, customer, driver, otherDriver, clerk;
let tripIds, driverIds;

async function clear() {
  assertTestDatabase();
  await pool.query('TRUNCATE route_sheet_trip_drivers, route_sheet_trip_operations');
  await pool.query(
    'TRUNCATE tickets, booking_guest_access_tokens, booking_benefit_reviews, booking_proof_receipt_results, booking_seat_allocations, bookings, booking_trip_locks',
  );
  await pool.query('TRUNCATE cooperatives,users,auth_sessions CASCADE');
}

async function insertUser(email, role, cooperativeId = null) {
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

async function publishSheet(busId) {
  const fixture = makeFixture({ ...owner, busId, date: DATE });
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
  const created = await admin.request('/api/v1/route-sheets', 'POST', {
    busGroupId: owner.busGroupId,
    routeDate: DATE,
  });
  const endpoint = `/api/v1/route-sheets/${(await created.json()).routeSheet.id}`;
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
  return (await published.json()).routeSheet.commercial.tripIds;
}

// Venta pagada del cliente sobre el primer viaje publicado (fixture de CRF-000069).
// Los asientos del fixture se sustituyen por los dos primeros del bus publicado (mapa real).
async function soldBookingOn(tripId, ownerId) {
  const row = soldRowWithTrip();
  const map = await clerk.request(
    `/api/v1/counter/seat-map?tripId=${tripId}&fromPosition=0&toPosition=1`,
  );
  expect(map.status).toBe(200);
  const [seat1, seat2] = (await map.json()).seats.map(({ seatId }) => seatId);
  const summary = JSON.parse(
    JSON.stringify(row.summary)
      .replaceAll('trip-ticket', tripId)
      .replaceAll('"seat-1"', JSON.stringify(seat1))
      .replaceAll('"seat-2"', JSON.stringify(seat2)),
  );
  summary.cooperativeId = owner.cooperativeId;
  await pool.query('INSERT INTO booking_trip_locks VALUES($1,$2)', [owner.cooperativeId, tripId]);
  await pool.query(
    `INSERT INTO bookings(id,cooperative_id,trip_id,owner_id,from_position,to_position,status,summary,
    base_price_cents,discount_cents,total_price_cents,created_at,expires_at,
    proof_window_started_at,proof_window_seconds,proof_reception_state,accepted_proof_id,proof_received_at)
    VALUES($1,$2,$3,$4,0,1,'PENDING_PAYMENT',$5,1000,0,1000,'2026-11-04T14:00:00Z',
    '2026-11-04T14:05:00Z','2026-11-04T14:00:00Z',300,'RECEIVED','proof-ticket','2026-11-04T14:01:00Z')`,
    [BOOKING, owner.cooperativeId, tripId, ownerId, summary],
  );
  for (const passenger of summary.passengers)
    await pool.query(
      `INSERT INTO booking_seat_allocations VALUES($1,$2,$3,$4,0,1,'RESERVED',true)`,
      [BOOKING, owner.cooperativeId, tripId, passenger.seatId],
    );
  await new PgBookingSaleConfirmer({
    pool,
    clock: () => new Date('2026-11-04T14:02:00Z'),
  }).confirmSale({
    bookingId: BOOKING,
    cooperativeId: owner.cooperativeId,
    paymentProofId: 'proof-ticket',
  });
}

async function issuedTickets() {
  const response = await customer.request(`/api/v1/tickets/bookings/${BOOKING}`);
  expect(response.status).toBe(200);
  return (await response.json()).tickets;
}

const assign = (tripId, driverId) =>
  pool.query(
    'INSERT INTO route_sheet_trip_drivers(trip_id,cooperative_id,driver_id,assigned_by) VALUES($1,$2,$3,$3)',
    [tripId, owner.cooperativeId, driverId],
  );
const operations = (now) =>
  operateDriverTrips({
    tripOperationRepository: new PgTripOperationRepository(pool),
    now: () => new Date(now),
  });
const identity = (driverId) => ({
  tripId: tripIds[0],
  cooperativeId: owner.cooperativeId,
  driverId,
});
const validate = (browser, qr) => browser.request(BOARDINGS, 'POST', { qr });
const errorCode = async (response) => (await response.json()).error.code;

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
    JWT_SECRET: 'abordaje-chofer-qa-secret-abc-1234567890',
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
  ({ first: owner } = await fleetFixtures(pool));
  const busId = (await new PgBusRepository(pool).create(busRequest({ ...owner }))).id;
  await insertUser('abordaje-admin@example.ec', 'COOPERATIVE_ADMIN', owner.cooperativeId);
  await insertUser('abordaje-oficinista@example.ec', 'CLERK', owner.cooperativeId);
  const ownerId = await insertUser('abordaje-cliente@example.ec', 'CUSTOMER');
  driverIds = [
    await insertUser('abordaje-chofer@example.ec', 'DRIVER', owner.cooperativeId),
    await insertUser('abordaje-chofer2@example.ec', 'DRIVER', owner.cooperativeId),
  ];
  admin = await signIn('abordaje-admin@example.ec');
  clerk = await signIn('abordaje-oficinista@example.ec');
  customer = await signIn('abordaje-cliente@example.ec');
  driver = await signIn('abordaje-chofer@example.ec');
  otherDriver = await signIn('abordaje-chofer2@example.ec');
  tripIds = await publishSheet(busId);
  await soldBookingOn(tripIds[0], ownerId);
  await assign(tripIds[0], driverIds[0]);
  await assign(tripIds[1], driverIds[1]);
});

test('el chofer valida el QR de su viaje en curso y el segundo intento se rechaza', async () => {
  await operations(FIRST_DEPARTURE - 30 * MINUTE).start(identity(driverIds[0]));
  const [ticket] = await issuedTickets();
  const response = await validate(driver, ticket.qrPayload);
  expect(response.status).toBe(200);
  expect((await response.json()).boarding).toMatchObject({ status: 'BOARDED', code: ticket.code });
  const stored = await pool.query('SELECT boarded_by FROM tickets WHERE code=$1', [ticket.code]);
  expect(stored.rows[0].boarded_by).toBe(driverIds[0]);
  const again = await validate(driver, ticket.qrPayload);
  expect(again.status).toBe(409);
  expect((await again.json()).boarding.status).toBe('ALREADY_BOARDED');
});

test('sin iniciar o con el viaje finalizado el chofer no valida, y al finalizar tampoco el personal', async () => {
  const [ticket] = await issuedTickets();
  const before = await validate(driver, ticket.qrPayload);
  expect(before.status).toBe(409);
  expect(await errorCode(before)).toBe('BOARDING_TRIP_NOT_IN_PROGRESS');
  await operations(FIRST_DEPARTURE).start(identity(driverIds[0]));
  await operations(FIRST_DEPARTURE + 70 * MINUTE).finish(identity(driverIds[0]));
  const after = await validate(driver, ticket.qrPayload);
  expect(after.status).toBe(409);
  expect(await errorCode(after)).toBe('BOARDING_TRIP_FINISHED');
  // Decisión de Edwin: al finalizar el viaje se cierra el abordaje para todos.
  for (const staff of [clerk, admin]) {
    const closed = await validate(staff, ticket.qrPayload);
    expect(closed.status).toBe(409);
    expect(await errorCode(closed)).toBe('BOARDING_TRIP_FINISHED');
  }
  const stored = await pool.query('SELECT boarded_at FROM tickets WHERE code=$1', [ticket.code]);
  expect(stored.rows[0].boarded_at).toBeNull();
});

// CRF-000030 T6: hoja de pasajeros con la composición real (asientos de Hojas de ruta).
test('la hoja de pasajeros muestra el abordaje real y al finalizar marca quién no abordó', async () => {
  const path = `/api/v1/tickets/driver/trips/${tripIds[0]}/passengers`;
  await operations(FIRST_DEPARTURE).start(identity(driverIds[0]));
  const [first, second] = await issuedTickets();
  expect((await validate(driver, first.qrPayload)).status).toBe(200);
  const response = await driver.request(path);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const manifest = await response.json();
  expect(manifest.tripStatus).toBe('IN_PROGRESS');
  expect(manifest.passengers.map((p) => [p.fullName, p.boardingStatus])).toEqual([
    [first.passenger.fullName, 'BOARDED'],
    [second.passenger.fullName, 'PENDING'],
  ]);
  for (const passenger of manifest.passengers) {
    expect(Object.keys(passenger).sort()).toEqual(['boardingStatus', 'fullName', 'seatNumber']);
    expect(Number.isSafeInteger(passenger.seatNumber)).toBe(true);
  }
  const body = JSON.stringify(manifest);
  for (const hidden of [second.passenger.identificationNumber, first.seatId, first.code])
    expect(body).not.toContain(hidden);
  await operations(FIRST_DEPARTURE + 70 * MINUTE).finish(identity(driverIds[0]));
  const finished = await (await driver.request(path)).json();
  expect(finished.passengers.map((p) => p.boardingStatus)).toEqual(['BOARDED', 'NOT_BOARDED']);
  const foreign = await otherDriver.request(path);
  expect(foreign.status).toBe(404);
  expect(await errorCode(foreign)).toBe('DRIVER_PASSENGER_MANIFEST_NOT_FOUND');
  for (const other of [clerk, admin, customer])
    expect((await other.request(path)).status).toBe(403);
});

test('el chofer de otro viaje recibe 404 sin datos y el oficinista sigue validando', async () => {
  await operations(FIRST_DEPARTURE).start(identity(driverIds[0]));
  const [ticket] = await issuedTickets();
  const foreign = await validate(otherDriver, ticket.qrPayload);
  expect(foreign.status).toBe(404);
  expect(await errorCode(foreign)).toBe('BOARDING_TICKET_NOT_FOUND');
  expect(
    JSON.stringify(await (await validate(otherDriver, ticket.qrPayload)).json()),
  ).not.toContain(ticket.passenger.fullName);
  expect((await validate(clerk, ticket.qrPayload)).status).toBe(200);
});

// CRF-000030 T5: venta a bordo con pasajero ONBOARD, efectivo y QR del flujo de abordaje.
describe('venta a bordo y reporte del viaje', () => {
  const ONBOARD = '/api/v1/driver/onboard-sales';
  const post = (browser, path, body, headers = {}) =>
    fetch(baseUrl + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': browser.csrf,
        cookie: [...browser.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
        ...headers,
      },
      body: JSON.stringify(body),
    });
  const segment = (seatId) => ({ tripId: tripIds[0], fromPosition: 0, toPosition: 1, seatId });

  async function freeSeat(browser = driver) {
    const response = await browser.request(
      `${ONBOARD}/availability?tripId=${tripIds[0]}&fromPosition=0&toPosition=1`,
    );
    expect(response.status).toBe(200);
    return (await response.json()).seats.find((seat) => seat.status === 'AVAILABLE').seatId;
  }

  async function quote(seatId, browser = driver) {
    const response = await post(browser, `${ONBOARD}/summary`, segment(seatId));
    expect(response.status).toBe(200);
    return response.json();
  }

  function create(seatId, summaryRevision, key = randomUUID(), browser = driver) {
    return post(
      browser,
      `${ONBOARD}/bookings`,
      { ...segment(seatId), summaryAccepted: true, acceptedSummaryRevision: summaryRevision },
      { 'Idempotency-Key': key },
    );
  }

  async function sell(seatId) {
    const { summary, summaryRevision } = await quote(seatId);
    const created = await create(seatId, summaryRevision);
    expect(created.status).toBe(201);
    const { booking } = await created.json();
    const paid = await post(driver, `${ONBOARD}/bookings/${booking.bookingId}/cash`, {
      cashReceiptId: randomUUID(),
      amountCents: summary.totals.totalPriceCents,
    });
    expect(paid.status).toBe(200);
    return { summary, booking, sale: (await paid.json()).sale };
  }

  beforeEach(() => operations(FIRST_DEPARTURE).start(identity(driverIds[0])));

  test('el chofer ve las paradas y tramos con precio de su viaje en curso', async () => {
    const response = await driver.request(`${ONBOARD}/trips/${tripIds[0]}`);
    expect(response.status).toBe(200);
    const { trip } = await response.json();
    expect(trip.tripId).toBe(tripIds[0]);
    expect(trip.routePoints.map((p) => p.position)).toEqual([0, 1]);
    expect(trip.segments).toEqual([{ fromPosition: 0, toPosition: 1, amountCents: 450 }]);
  });

  test('vende un asiento en efectivo sin datos personales y el QR sirve para abordar', async () => {
    const seatId = await freeSeat();
    const { summary, booking, sale } = await sell(seatId);
    expect(summary.totals.totalPriceCents).toBe(450);
    expect(summary.totals.discountCents).toBe(0);
    expect(sale).toMatchObject({ bookingId: booking.bookingId, status: 'SOLD' });
    const { rows } = await pool.query('SELECT owner_id,sold_by,summary FROM bookings WHERE id=$1', [
      booking.bookingId,
    ]);
    expect(rows[0].owner_id).toBe(`counter:${owner.cooperativeId}`);
    expect(rows[0].sold_by).toBe(driverIds[0]);
    expect(rows[0].summary.passengers).toEqual([
      expect.objectContaining({ seatId, kind: 'ONBOARD' }),
    ]);
    for (const field of ['fullName', 'identificationNumber', 'birthDate', 'contact'])
      expect(rows[0].summary.passengers[0]).not.toHaveProperty(field);

    const tickets = await driver.request(`/api/v1/tickets/driver/bookings/${booking.bookingId}`);
    expect(tickets.status).toBe(200);
    const [ticket] = (await tickets.json()).tickets;
    expect(ticket.passenger).toEqual({ kind: 'ONBOARD', displayName: 'Pasajero a bordo' });
    const boarded = await validate(driver, ticket.qrPayload);
    expect(boarded.status).toBe(200);
    expect((await boarded.json()).boarding.passenger.fullName).toBe('Pasajero a bordo');
    const manifest = await (
      await driver.request(`/api/v1/tickets/driver/trips/${tripIds[0]}/passengers`)
    ).json();
    expect(manifest.passengers).toContainEqual(
      expect.objectContaining({ fullName: 'Pasajero a bordo', boardingStatus: 'BOARDED' }),
    );
    const seats = await (
      await driver.request(
        `${ONBOARD}/availability?tripId=${tripIds[0]}&fromPosition=0&toPosition=1`,
      )
    ).json();
    expect(seats.seats.find((seat) => seat.seatId === seatId).status).toBe('SOLD');
  });

  test('un reintento con la misma clave no vende ni cobra dos veces', async () => {
    const seatId = await freeSeat();
    const { summary, summaryRevision } = await quote(seatId);
    const key = randomUUID();
    const first = await create(seatId, summaryRevision, key);
    const again = await create(seatId, summaryRevision, key);
    expect(first.status).toBe(201);
    expect(again.status).toBe(201);
    const { booking } = await first.json();
    expect((await again.json()).booking.bookingId).toBe(booking.bookingId);
    const receipt = { cashReceiptId: randomUUID(), amountCents: summary.totals.totalPriceCents };
    const path = `${ONBOARD}/bookings/${booking.bookingId}/cash`;
    expect((await post(driver, path, receipt)).status).toBe(200);
    expect((await post(driver, path, receipt)).status).toBe(200);
    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM bookings WHERE owner_id=$1 AND status='SOLD'",
      [`counter:${owner.cooperativeId}`],
    );
    expect(rows[0].n).toBe(1);
  });

  test('dos ventas simultáneas del mismo asiento: solo una se concreta', async () => {
    const seatId = await freeSeat();
    const { summaryRevision } = await quote(seatId);
    const results = await Promise.all([
      create(seatId, summaryRevision),
      create(seatId, summaryRevision),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const sold = await sell(seatId).catch((error) => error);
    expect(sold).toBeInstanceOf(Error);
  });

  test('no se piden ni aceptan datos personales ni descuentos', async () => {
    const seatId = await freeSeat();
    const withName = await post(driver, `${ONBOARD}/summary`, {
      ...segment(seatId),
      fullName: 'Nombre Inventado',
    });
    expect(withName.status).toBe(400);
  });

  test('sin el viaje en curso o con un viaje ajeno no se vende', async () => {
    const seatId = await freeSeat();
    const foreign = await post(otherDriver, `${ONBOARD}/summary`, segment(seatId));
    expect(foreign.status).toBe(404);
    await operations(FIRST_DEPARTURE + 70 * MINUTE).finish(identity(driverIds[0]));
    const finished = await post(driver, `${ONBOARD}/summary`, segment(seatId));
    expect(finished.status).toBe(404);
    expect((await driver.request(`${ONBOARD}/trips/${tripIds[0]}`)).status).toBe(404);
  });

  // CRF-000030 T7: reporte del viaje finalizado con abordaje y venta a bordo.
  test('el reporte se genera al finalizar con totales, efectivo a bordo y pasajeros', async () => {
    const report = `/api/v1/tickets/driver/trips/${tripIds[0]}/report`;
    const [first] = await issuedTickets();
    expect((await validate(driver, first.qrPayload)).status).toBe(200);
    await sell(await freeSeat());
    const early = await driver.request(report);
    expect(early.status).toBe(409);
    expect(await errorCode(early)).toBe('DRIVER_TRIP_REPORT_NOT_FINISHED');
    await operations(FIRST_DEPARTURE + 70 * MINUTE).finish(identity(driverIds[0]));
    const response = await driver.request(report);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body.trip).toMatchObject({
      tripId: tripIds[0],
      driverEmail: 'abordaje-chofer@example.ec',
      startedAt: new Date(FIRST_DEPARTURE).toISOString(),
      finishedAt: new Date(FIRST_DEPARTURE + 70 * MINUTE).toISOString(),
    });
    expect(typeof body.trip.plate).toBe('string');
    expect(body.totals).toEqual({
      sold: 3,
      boarded: 1,
      notBoarded: 2,
      onboardSales: 1,
      onboardCashCents: 450,
    });
    expect(body.passengers.map((p) => p.fullName)).toContain('Pasajero a bordo');
    expect(JSON.stringify(body)).not.toContain(first.passenger.identificationNumber);
    expect((await otherDriver.request(report)).status).toBe(404);
    for (const other of [clerk, admin, customer])
      expect((await other.request(report)).status).toBe(403);
  });

  test('el oficinista y el cliente no usan la venta a bordo ni el chofer la boletería', async () => {
    for (const other of [clerk, admin, customer])
      expect((await other.request(`${ONBOARD}/trips/${tripIds[0]}`)).status).toBe(403);
    const seatMap = `/api/v1/counter/seat-map?tripId=${tripIds[0]}&fromPosition=0&toPosition=1`;
    expect((await driver.request(seatMap)).status).toBe(403);
    // Una venta que no es a bordo (aquí, la del cliente) no se abre como chofer.
    expect((await driver.request(`/api/v1/tickets/driver/bookings/${BOOKING}`)).status).toBe(404);
  });
});

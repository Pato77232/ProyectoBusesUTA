// CRF-000069: validación del QR del boleto al abordar, con PostgreSQL y HTTP reales.
const http = require('node:http');
const createApp = require('../../../src/app');
const { createAuthModule } = require('../../../src/modules/auth');
const { createBookingTicketQueries } = require('../../../src/modules/bookings');
const PgBookingSaleConfirmer = require('../../../src/modules/bookings/infrastructure/pg-booking-sale-confirmer');
const { createTicketsModule } = require('../../../src/modules/tickets');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../../helpers/database');
const { rollbackBefore } = require('../../helpers/migration-target');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { soldRowWithTrip } = require('../../helpers/sold-booking-ticket-trip');
const Browser = require('../../helpers/session-browser');

const PASSWORD = 'clave ficticia de abordaje 2030';
const env = { JWT_SECRET: 'secreto-ficticio-abordaje-solo-pruebas-123456', JWT_EXPIRES_IN: '30m' };
const BOOKING = 'venta-abordaje-qa';
const BOARDINGS = '/api/v1/tickets/boardings';
let pool;
let server;
let url;
let own;
let other;
let customer;

async function cooperative(name, ruc) {
  return (
    await pool.query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING id', [name, ruc])
  ).rows[0].id;
}

async function user(email, role, cooperativeId = null) {
  const hash = await (await createHasher()).hash(PASSWORD);
  const { rows } = await pool.query(
    'INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,$2,$3,$4) RETURNING id',
    [email, hash, role, cooperativeId],
  );
  return rows[0].id;
}

async function as(email) {
  const browser = new Browser(url);
  await browser.login(email, PASSWORD);
  return browser;
}

async function soldBooking(ownerId, status = 'SOLD') {
  const row = soldRowWithTrip();
  row.summary.cooperativeId = own;
  await pool.query('INSERT INTO booking_trip_locks VALUES($1,$2)', [own, 'trip-ticket']);
  await pool.query(
    `INSERT INTO bookings(id,cooperative_id,trip_id,owner_id,from_position,to_position,status,summary,
    base_price_cents,discount_cents,total_price_cents,created_at,expires_at,
    proof_window_started_at,proof_window_seconds,proof_reception_state,accepted_proof_id,proof_received_at)
    VALUES($1,$2,'trip-ticket',$3,0,1,'PENDING_PAYMENT',$4,1000,0,1000,'2026-11-04T14:00:00Z',
    '2026-11-04T14:05:00Z','2026-11-04T14:00:00Z',300,'RECEIVED','proof-ticket','2026-11-04T14:01:00Z')`,
    [BOOKING, own, ownerId, row.summary],
  );
  for (const passenger of row.summary.passengers)
    await pool.query(
      `INSERT INTO booking_seat_allocations VALUES($1,$2,'trip-ticket',$3,0,1,'RESERVED',true)`,
      [BOOKING, own, passenger.seatId],
    );
  if (status === 'SOLD')
    await new PgBookingSaleConfirmer({
      pool,
      clock: () => new Date('2026-11-04T14:02:00Z'),
    }).confirmSale({ bookingId: BOOKING, cooperativeId: own, paymentProofId: 'proof-ticket' });
  return row.summary.passengers;
}

async function issuedTickets() {
  const response = await customer.request(`/api/v1/tickets/bookings/${BOOKING}`);
  expect(response.status).toBe(200);
  return (await response.json()).tickets;
}

const validate = (browser, qr) => browser.request(BOARDINGS, 'POST', { qr });

beforeAll(async () => {
  assertTestDatabase();
  runMigration();
  pool = testPool();
  const auth = await createAuthModule({ pool, env });
  const tickets = createTicketsModule({
    pool,
    auth,
    soldBookings: createBookingTicketQueries({ pool }),
  });
  server = http.createServer(createApp({ auth, tickets, pool }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  assertTestDatabase();
  await pool.query(
    'TRUNCATE tickets, auth_sessions, users, booking_guest_access_tokens, booking_benefit_reviews, booking_proof_receipt_results, booking_seat_allocations, bookings, booking_trip_locks, cooperatives CASCADE',
  );
  own = await cooperative('Cooperativa Ambato', '0011111111111');
  other = await cooperative('Cooperativa Quito', '1790011674001');
  const ownerId = await user('cliente-abordaje@example.ec', 'CUSTOMER');
  await user('oficinista@ambato.ec', 'CLERK', own);
  await user('admin@ambato.ec', 'COOPERATIVE_ADMIN', own);
  await user('oficinista@quito.ec', 'CLERK', other);
  await soldBooking(ownerId);
  customer = await as('cliente-abordaje@example.ec');
});

afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
});

describe('CRF-000069: validar el QR al abordar', () => {
  test('el oficinista valida el QR: marca el abordaje y muestra pasajero y viaje', async () => {
    const [ticket] = await issuedTickets();
    const clerk = await as('oficinista@ambato.ec');
    const response = await validate(clerk, ticket.qrPayload);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const { boarding } = await response.json();
    expect(boarding).toMatchObject({
      status: 'BOARDED',
      code: ticket.code,
      passenger: { fullName: ticket.passenger.fullName, number: 1, total: 2 },
      trip: { origin: 'Ambato', destination: 'Latacunga' },
    });
    expect(JSON.stringify(boarding)).not.toContain(ticket.passenger.identificationNumber);
    const stored = await pool.query('SELECT boarded_at, boarded_by FROM tickets WHERE code=$1', [
      ticket.code,
    ]);
    expect(stored.rows[0].boarded_at).not.toBeNull();
    expect(stored.rows[0].boarded_by).toEqual(expect.any(String));
  });

  test('un boleto ya abordado responde 409 con la hora del primer uso', async () => {
    const [ticket] = await issuedTickets();
    const clerk = await as('oficinista@ambato.ec');
    const first = await (await validate(clerk, ticket.qrPayload)).json();
    const admin = await as('admin@ambato.ec');
    const second = await validate(admin, ticket.code.toLowerCase());
    expect(second.status).toBe(409);
    const body = await second.json();
    expect(body.error).toEqual({
      code: 'BOARDING_ALREADY_USED',
      message: expect.stringMatching(
        /^Este boleto ya se usó para abordar el .+[^.]\.$|^Este boleto ya se usó para abordar el .+ m\.$/,
      ),
    });
    expect(body.boarding).toEqual({
      status: 'ALREADY_BOARDED',
      code: ticket.code,
      boardedAt: first.boarding.boardedAt,
    });
  });

  test('C2: dos validaciones simultáneas del mismo boleto aprueban solo una', async () => {
    const [ticket] = await issuedTickets();
    const clerk = await as('oficinista@ambato.ec');
    const admin = await as('admin@ambato.ec');
    const responses = await Promise.all(
      [clerk, admin, clerk, admin].map((browser) => validate(browser, ticket.qrPayload)),
    );
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 409, 409, 409]);
    const boarded = await pool.query(
      'SELECT count(*)::int AS n FROM tickets WHERE code=$1 AND boarded_at IS NOT NULL',
      [ticket.code],
    );
    expect(boarded.rows[0].n).toBe(1);
  });

  test('boleto de otra cooperativa o inexistente responde 404 sin datos', async () => {
    const [ticket] = await issuedTickets();
    const foreign = await as('oficinista@quito.ec');
    const response = await validate(foreign, ticket.qrPayload);
    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error.code).toBe('BOARDING_TICKET_NOT_FOUND');
    expect(JSON.stringify(body)).not.toContain(ticket.passenger.fullName);
    const clerk = await as('oficinista@ambato.ec');
    expect((await validate(clerk, 'TRANSVIAJE:TICKET:AAAAAAAAAAAAAAAAAAAAAAAAAA')).status).toBe(
      404,
    );
    expect((await validate(clerk, 'esto no es un boleto')).status).toBe(400);
    const untouched = await pool.query('SELECT boarded_at FROM tickets WHERE code=$1', [
      ticket.code,
    ]);
    expect(untouched.rows[0].boarded_at).toBeNull();
  });

  test('una venta que ya no está aprobada no se valida', async () => {
    const [ticket] = await issuedTickets();
    // Simula una venta que dejó de estar aprobada (estado coherente con las restricciones).
    await pool.query(
      `UPDATE bookings SET status='REJECTED', sold_at=NULL, rejected_at=now(),
       rejection_justification='Prueba de abordaje', rejected_by='qa' WHERE id=$1`,
      [BOOKING],
    );
    const clerk = await as('oficinista@ambato.ec');
    const response = await validate(clerk, ticket.qrPayload);
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe('BOARDING_TICKET_NOT_FOUND');
    const untouched = await pool.query('SELECT boarded_at FROM tickets WHERE code=$1', [
      ticket.code,
    ]);
    expect(untouched.rows[0].boarded_at).toBeNull();
  });

  test('cliente recibe 403, sin sesión 401 y sin CSRF 403', async () => {
    const [ticket] = await issuedTickets();
    expect((await validate(customer, ticket.qrPayload)).status).toBe(403);
    expect((await validate(new Browser(url), ticket.qrPayload)).status).toBe(401);
    const clerk = await as('oficinista@ambato.ec');
    clerk.csrf = 'manipulado';
    expect((await validate(clerk, ticket.qrPayload)).status).toBe(403);
    const untouched = await pool.query('SELECT boarded_at FROM tickets WHERE code=$1', [
      ticket.code,
    ]);
    expect(untouched.rows[0].boarded_at).toBeNull();
  });

  test('la migración se revierte sin tocar los boletos y se vuelve a aplicar', async () => {
    const [ticket] = await issuedTickets();
    await rollbackBefore(pool, '1794550000000-ticket-boardings');
    runMigration('down');
    const columns = async () =>
      (
        await pool.query(
          "SELECT 1 FROM information_schema.columns WHERE table_name='tickets' AND column_name='boarded_at'",
        )
      ).rowCount;
    expect(await columns()).toBe(0);
    const kept = await pool.query('SELECT code FROM tickets WHERE code=$1', [ticket.code]);
    expect(kept.rowCount).toBe(1);
    runMigration('up');
    expect(await columns()).toBe(1);
  });
});

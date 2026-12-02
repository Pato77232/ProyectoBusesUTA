// CRF-000049 (A-05): sustitución del bus averiado en una hoja publicada, con PostgreSQL real.
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const makeFixture = require('../../helpers/route-programming');
const Browser = require('../../helpers/session-browser');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const {
  createBaseSeatLayouts,
} = require('../../../src/modules/fleet/infrastructure/seat-layout-bases');

const migration = require('../../../migrations/1794500000000-route-sheet-bus-replacements');

const PASSWORD = 'clave-reemplazo-bus-ficticia-2030';
const DATE = '2030-01-01';
const [SINGLE_DECK, DOUBLE_DECK] = createBaseSeatLayouts();
let pool, running, baseUrl, hash, owner, other, admin, otherAdmin, customer;
let sheetId, tripIds, buses, otherGroupId;

async function clear() {
  assertTestDatabase();
  await pool.query(
    'TRUNCATE booking_guest_access_tokens,booking_proof_receipt_results,booking_seat_allocations,bookings,booking_trip_locks',
  );
  await pool.query('TRUNCATE cooperatives,users,auth_sessions CASCADE');
}

async function createBus(scope, n, layout) {
  const data = { plate: `TBM-00${20 + n}`, vin: `VIN00${20 + n}`, unitNumber: `0${n}` };
  return (await new PgBusRepository(pool).create(busRequest({ ...scope, data, layout }))).id;
}

async function insertFrequencies(fixture, cooperativeId, busGroupId) {
  for (const frequency of fixture.frequencies)
    await pool.query(
      'INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number,bus_group_id) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [
        frequency.id,
        cooperativeId,
        frequency.origin,
        frequency.destination,
        frequency.departureTime,
        frequency.antResolutionNumber,
        busGroupId,
      ],
    );
}

async function publishSheet(busId) {
  const fixture = makeFixture({ ...owner, busId, date: DATE });
  await insertFrequencies(fixture, owner.cooperativeId, owner.busGroupId);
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
      vipSurchargeBps: 2500,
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

async function occupySeat(tripId, seatId, db = pool) {
  const bookingId = randomUUID();
  const now = new Date();
  await db.query('INSERT INTO booking_trip_locks VALUES($1,$2) ON CONFLICT DO NOTHING', [
    owner.cooperativeId,
    tripId,
  ]);
  await db.query(
    `INSERT INTO bookings(
      id,cooperative_id,trip_id,owner_id,from_position,to_position,status,summary,
      base_price_cents,discount_cents,total_price_cents,created_at,expires_at,
      proof_window_started_at,proof_window_seconds,proof_reception_state,accepted_proof_id,proof_received_at
    ) VALUES($1,$2,$3,'owner-replacement',0,1,'PENDING_PAYMENT',$4,450,0,450,$5,$6,$5,300,'RECEIVED','proof-replacement',$5)`,
    [
      bookingId,
      owner.cooperativeId,
      tripId,
      { passengers: [{ seatId }], totalPriceCents: 450 },
      now,
      new Date(now.getTime() + 300000),
    ],
  );
  await db.query(
    `INSERT INTO booking_seat_allocations
      (booking_id,cooperative_id,trip_id,seat_id,from_position,to_position,status,active)
      VALUES($1,$2,$3,$4,0,1,'RESERVED',true)`,
    [bookingId, owner.cooperativeId, tripId, seatId],
  );
}

// Un asiento que solo existe en el bus de dos pisos.
const upperSeat = (seats) =>
  seats.filter((s) => s.label > SINGLE_DECK.capacity).sort((a, b) => a.label - b.label)[0];
const query = (tripId) => `tripId=${tripId}&fromPosition=0&toPosition=1`;
async function seatMap(tripId) {
  const response = await customer.request(`/api/v1/bookings/seat-map?${query(tripId)}`);
  expect(response.status).toBe(200);
  return (await response.json()).seats;
}
async function availability(tripId) {
  const response = await customer.request(`/api/v1/bookings/availability?${query(tripId)}`);
  expect(response.status).toBe(200);
  return (await response.json()).seats;
}
const replace = (body, browser = admin, id = sheetId) =>
  browser.request(`/api/v1/route-sheets/${id}/bus-replacements`, 'POST', {
    fromBusId: buses.broken,
    toBusId: buses.spare,
    effectiveFrom: `${DATE}T00:00:00-05:00`,
    reason: 'Falla de motor en Ambato',
    ...body,
  });
const errorCode = async (response) => (await response.json()).error.code;
const replacementCount = async () =>
  (await pool.query('SELECT count(*)::int n FROM route_sheet_trip_bus_replacements')).rows[0].n;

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
    JWT_SECRET: 'reemplazo-bus-qa-secret-abc-1234567890',
    NODE_ENV: 'test',
    BOOKING_EXPIRATION_ENABLED: 'false',
  });
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (running) await running.stop();
  if (pool) {
    await clear();
    await pool.end();
  }
});

beforeEach(async () => {
  await clear();
  ({ first: owner, second: other } = await fleetFixtures(pool));
  otherGroupId = (
    await pool.query(
      "INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Reserva','LONG_ROUTE') RETURNING id",
      [owner.cooperativeId],
    )
  ).rows[0].id;
  const reserve = { cooperativeId: owner.cooperativeId, busGroupId: otherGroupId };
  buses = {
    broken: await createBus(owner, 1, DOUBLE_DECK),
    spare: await createBus(reserve, 2, DOUBLE_DECK),
    small: await createBus(owner, 3, SINGLE_DECK),
    foreign: await createBus(other, 4, DOUBLE_DECK),
  };
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('replace-admin@example.ec',$1,'COOPERATIVE_ADMIN',$2),('replace-other@example.ec',$1,'COOPERATIVE_ADMIN',$3),('replace-customer@example.ec',$1,'CUSTOMER',NULL)",
    [hash, owner.cooperativeId, other.cooperativeId],
  );
  admin = new Browser(baseUrl);
  otherAdmin = new Browser(baseUrl);
  customer = new Browser(baseUrl);
  await admin.login('replace-admin@example.ec', PASSWORD);
  await otherAdmin.login('replace-other@example.ec', PASSWORD);
  await customer.login('replace-customer@example.ec', PASSWORD);
  ({ id: sheetId, tripIds } = await publishSheet(buses.broken));
});

test('reemplaza el bus en las salidas futuras, conserva el asiento ocupado y lo audita', async () => {
  const before = await seatMap(tripIds[0]);
  const seat = upperSeat(before);
  await occupySeat(tripIds[0], seat.seatId);

  const response = await replace({});
  expect(response.status).toBe(201);
  const { replacement } = await response.json();
  expect(replacement).toMatchObject({
    routeSheetId: sheetId,
    fromBusId: buses.broken,
    toBusId: buses.spare,
    reason: 'Falla de motor en Ambato',
  });
  expect(replacement.affectedTrips.map((t) => t.tripId)).toEqual(tripIds);

  const after = await seatMap(tripIds[0]);
  expect(after.find((s) => s.label === seat.label)).toEqual(seat);
  expect(after).toHaveLength(before.length);
  const occupied = (await availability(tripIds[0])).find((s) => s.seatId === seat.seatId);
  expect(occupied.status).not.toBe('AVAILABLE');

  const logs = await admin.request(`/api/v1/route-sheets/${sheetId}/modification-logs`);
  expect(logs.status).toBe(200);
  const audit = (
    await pool.query(
      "SELECT entity_id,reason,modified_by,old_value,new_value FROM route_sheet_modification_logs WHERE action='BUS_REPLACEMENT' ORDER BY entity_id",
    )
  ).rows;
  expect(audit).toHaveLength(tripIds.length);
  expect(audit.every((row) => row.reason === 'Falla de motor en Ambato' && row.modified_by)).toBe(
    true,
  );
  expect(audit[0].old_value).toEqual({ busId: buses.broken });
  expect(audit[0].new_value).toMatchObject({ busId: buses.spare });
  expect(await replacementCount()).toBe(tripIds.length);
});

test('cubre solo las salidas posteriores al instante indicado', async () => {
  const response = await replace({ effectiveFrom: `${DATE}T08:00:00-05:00` });
  expect(response.status).toBe(201);
  const { replacement } = await response.json();
  expect(replacement.affectedTrips.map((t) => t.tripId)).toEqual(tripIds.slice(1));
});

test('rechaza un bus sin el asiento ocupado y no registra nada', async () => {
  const seat = upperSeat(await seatMap(tripIds[0]));
  await occupySeat(tripIds[0], seat.seatId);
  const response = await replace({ toBusId: buses.small });
  expect(response.status).toBe(409);
  expect(await errorCode(response)).toBe('BUS_REPLACEMENT_SEATS_INCOMPATIBLE');
  expect(await replacementCount()).toBe(0);
  expect((await seatMap(tripIds[0])).find((s) => s.label === seat.label)).toEqual(seat);
});

test('rechaza un bus de reemplazo con otra salida en esos horarios', async () => {
  const fixture = makeFixture({
    cooperativeId: owner.cooperativeId,
    busGroupId: otherGroupId,
    busId: buses.spare,
    date: DATE,
  });
  // Mismos horarios con otras ciudades: la frecuencia es única por ruta y hora.
  const city = { Ambato: 'Riobamba', Latacunga: 'Guaranda', Quito: 'Cuenca' };
  for (const frequency of fixture.frequencies)
    Object.assign(frequency, {
      origin: city[frequency.origin],
      destination: city[frequency.destination],
    });
  fixture.body.programming.agendas[0].initialAvailability.locationKey = 'Riobamba';
  await insertFrequencies(fixture, owner.cooperativeId, otherGroupId);
  const draft = await admin.request('/api/v1/route-sheets', 'POST', {
    busGroupId: otherGroupId,
    routeDate: DATE,
  });
  expect(draft.status).toBe(201);
  const draftId = (await draft.json()).routeSheet.id;
  expect(
    (await admin.request(`/api/v1/route-sheets/${draftId}/programming`, 'PUT', fixture.body))
      .status,
  ).toBe(200);
  const response = await replace({});
  expect(response.status).toBe(409);
  expect(await errorCode(response)).toBe('BUS_REPLACEMENT_BUS_BUSY');
  expect(await replacementCount()).toBe(0);
});

test('valida la solicitud, la hoja y la cooperativa', async () => {
  const cases = [
    [{ reason: '  ' }, 400, 'BUS_REPLACEMENT_INVALID'],
    [{ effectiveFrom: '2020-01-01T00:00:00-05:00' }, 400, 'BUS_REPLACEMENT_INVALID'],
    [{ toBusId: buses.broken }, 400, 'BUS_REPLACEMENT_INVALID'],
    [{ cooperativeId: other.cooperativeId }, 400, 'BUS_REPLACEMENT_INVALID'],
    [{ toBusId: buses.foreign }, 404, 'BUS_NOT_FOUND'],
    [{ effectiveFrom: `${DATE}T12:00:00-05:00` }, 409, 'BUS_REPLACEMENT_NO_TRIPS'],
  ];
  for (const [body, status, code] of cases) {
    const response = await replace(body);
    expect([body, response.status]).toEqual([body, status]);
    expect(await errorCode(response)).toBe(code);
  }
  const foreignSheet = await replace({ fromBusId: buses.foreign }, otherAdmin);
  expect(foreignSheet.status).toBe(404);
  const missing = await replace({}, admin, randomUUID());
  expect(missing.status).toBe(404);
  expect((await replace({}, customer)).status).toBe(403);
  expect(await replacementCount()).toBe(0);
});

test('los reemplazos guardados no se pueden modificar, borrar ni revertir', async () => {
  expect((await replace({})).status).toBe(201);
  await expect(pool.query('DELETE FROM route_sheet_trip_bus_replacements')).rejects.toThrow(
    'El registro comercial es inmutable.',
  );
  await expect(pool.query("UPDATE route_sheet_bus_replacements SET reason='otro'")).rejects.toThrow(
    'El registro comercial es inmutable.',
  );
  const statements = [];
  migration.down({ sql: (statement) => statements.push(statement) });
  await expect(pool.query(statements.join(';'))).rejects.toThrow(
    'No se puede revertir con sustituciones de bus registradas.',
  );
  expect(await replacementCount()).toBe(tripIds.length);
});

// DES-1 y DES-2: el reemplazo toma el mismo candado de inventario que la reserva
// (INSERT … ON CONFLICT DO NOTHING y SELECT … FOR UPDATE sobre booking_trip_locks; espera en
// el primero que encuentre ocupado), así que espera a una reserva en curso
// y, al continuar, ve el asiento que esa reserva confirmó.
async function waitForLockWait(timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { rows } = await pool.query(
      `SELECT count(*)::int n FROM pg_stat_activity
       WHERE wait_event_type = 'Lock' AND query ILIKE '%booking_trip_locks%'`,
    );
    if (rows[0].n > 0) return true;
    await delay(50);
  }
  return false;
}

test('espera a la reserva que tiene el candado del viaje y valida con el asiento ya ocupado', async () => {
  const seat = upperSeat(await seatMap(tripIds[0]));
  const booking = await pool.connect();
  let pending;
  try {
    // Reserva en curso: mismo protocolo que pg-booking.repository (reserveTrip).
    await booking.query('BEGIN');
    await booking.query(
      'INSERT INTO booking_trip_locks (cooperative_id, trip_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [owner.cooperativeId, tripIds[0]],
    );
    await booking.query(
      'SELECT trip_id FROM booking_trip_locks WHERE cooperative_id = $1 AND trip_id = $2 FOR UPDATE',
      [owner.cooperativeId, tripIds[0]],
    );
    await occupySeat(tripIds[0], seat.seatId, booking);

    pending = replace({ toBusId: buses.small });
    expect(await waitForLockWait()).toBe(true);
    expect(await replacementCount()).toBe(0);
    await booking.query('COMMIT');
  } catch (error) {
    await booking.query('ROLLBACK').catch(() => {});
    await pending?.catch(() => {}); // no dejar la petición viva para la siguiente prueba
    throw error;
  } finally {
    booking.release();
  }

  // Tras confirmar la reserva, el reemplazo continúa y rechaza el bus sin ese asiento.
  const response = await pending;
  expect(response.status).toBe(409);
  expect(await errorCode(response)).toBe('BUS_REPLACEMENT_SEATS_INCOMPATIBLE');
  expect(await replacementCount()).toBe(0);
});

test('si falla a mitad de la transacción no deja reemplazos, auditoría ni candados tomados', async () => {
  const seat = upperSeat(await seatMap(tripIds[0]));
  await occupySeat(tripIds[0], seat.seatId);
  // Falla inducida solo en esta prueba: la auditoría se escribe después de los reemplazos.
  await pool.query(`CREATE FUNCTION crf49_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'fallo inducido CRF-000049'; END $$`);
  await pool.query(`CREATE TRIGGER crf49_fail_audit BEFORE INSERT ON route_sheet_modification_logs
    FOR EACH ROW WHEN (NEW.action = 'BUS_REPLACEMENT') EXECUTE FUNCTION crf49_fail_audit()`);
  try {
    const response = await replace({});
    expect(response.status).toBe(500);
  } finally {
    await pool.query('DROP TRIGGER crf49_fail_audit ON route_sheet_modification_logs');
    await pool.query('DROP FUNCTION crf49_fail_audit()');
  }

  expect(await replacementCount()).toBe(0);
  const { rows } = await pool.query(
    "SELECT (SELECT count(*)::int FROM route_sheet_bus_replacements) r, (SELECT count(*)::int FROM route_sheet_modification_logs WHERE action='BUS_REPLACEMENT') a",
  );
  expect(rows[0]).toEqual({ r: 0, a: 0 });
  // El candado del viaje quedó libre: una reserva lo toma sin esperar.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await expect(
      client.query(
        'SELECT trip_id FROM booking_trip_locks WHERE cooperative_id = $1 AND trip_id = $2 FOR UPDATE NOWAIT',
        [owner.cooperativeId, tripIds[0]],
      ),
    ).resolves.toBeDefined();
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
  // El viaje sigue con el bus original y el asiento ocupado intacto.
  expect((await seatMap(tripIds[0])).find((s) => s.label === seat.label)).toEqual(seat);
  expect((await replace({})).status).toBe(201);
});

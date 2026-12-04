const { randomUUID } = require('node:crypto');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Pool } = require('pg');
const { assertTestDatabase } = require('../../scripts/test-database');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const executeFile = promisify(execFile);
const { activeNames, historicalNames } = require('../../scripts/migration-catalog');
const { testPool } = require('../helpers/database');
const { fleetFixtures, busRequest } = require('../helpers/fleet-bus');
const PgBusRepository = require('../../src/modules/fleet/infrastructure/pg-bus.repository');

let admin;
beforeAll(() => {
  admin = testPool();
});
afterAll(async () => {
  await admin.end();
});

async function database(execute) {
  assertTestDatabase();
  const name = 'catalog_' + randomUUID().replaceAll('-', '') + '_test';
  const url = new URL(assertTestDatabase());
  url.pathname = '/' + name;
  await admin.query('CREATE DATABASE ' + name);
  const pool = new Pool({ connectionString: url.href });
  try {
    await execute({ pool, url: url.href });
  } finally {
    await pool.end();
    // Solo el nombre aleatorio creado por esta función y con sufijo _test.
    if (!/^catalog_[a-f0-9]{32}_test$/.test(name)) throw new Error('Base QA inválida.');
    await admin.query('DROP DATABASE ' + name);
  }
}
async function worker(url, action, input = {}) {
  const { stdout } = await executeFile(
    process.execPath,
    [path.join(__dirname, '../helpers/migration-worker.js'), action, JSON.stringify(input)],
    { env: { ...process.env, DATABASE_URL: url } },
  );
  const response = JSON.parse(stdout);
  if (response.error)
    throw Object.assign(new Error(response.error.message), { code: response.error.code });
  return response.result;
}
const migrate = (url, direction = 'up') => worker(url, 'migrate', { direction });
// Revierte por nombre hasta dejar `name` como última migración aplicada.
async function downTo(pool, url, name) {
  expect(activeNames).toContain(name);
  const { rows } = await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC');
  const position = rows.findIndex((row) => row.name === name);
  expect(position).toBeGreaterThanOrEqual(0);
  if (position > 0) {
    const report = await worker(url, 'downThrough', { target: rows[position - 1].name });
    expect(report.ok).toBe(true);
    expect(report.steps.map(({ migration, ok }) => ({ migration, ok }))).toEqual(
      rows.slice(0, position).map((row) => ({ migration: row.name, ok: true })),
    );
  }
  expect((await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC')).rows).toEqual(
    rows.slice(position),
  );
}
const rawRun = (url, names) => worker(url, 'raw', { names });
async function snapshot(pool) {
  const tables = (
    await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")
  ).rows;
  const data = {};
  for (const { tablename } of tables) {
    const quoted = '"' + tablename.replaceAll('"', '""') + '"';
    data[tablename] = (
      await pool.query(`SELECT row_to_json(t)::text AS row FROM public.${quoted} t ORDER BY 1`)
    ).rows;
  }
  const definitions = (
    await pool.query(`
    SELECT 'column' AS kind, table_name AS object, column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default,'') AS detail
      FROM information_schema.columns WHERE table_schema='public'
    UNION ALL SELECT 'constraint', c.relname, pg_get_constraintdef(k.oid)
      FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'
    UNION ALL SELECT 'index', tablename, indexdef FROM pg_indexes WHERE schemaname='public'
    UNION ALL SELECT 'function', p.proname, pg_get_functiondef(p.oid)
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'
    ORDER BY 1,2,3`)
  ).rows;
  return { data, definitions };
}
async function seedDevelop(pool, withVip = false) {
  const owners = await fleetFixtures(pool);
  const request = busRequest({
    ...owners.first,
    data: withVip ? { vipSeatKeys: ['deck-1-0-1'] } : {},
  });
  const bus = await new PgBusRepository(pool).create(request);
  const userId = randomUUID();
  await pool.query(
    "INSERT INTO users(id,email,password_hash,role) VALUES($1,'qa-migracion@example.ec','hash-ficticio','CUSTOMER')",
    [userId],
  );
  await pool.query("INSERT INTO auth_sessions(id,user_id,expires_at) VALUES($1,$2,'2030-01-01Z')", [
    randomUUID(),
    userId,
  ]);
  const { cooperativeId, busGroupId } = owners.first;
  const frequencyId = randomUUID();
  await pool.query(
    "INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number) VALUES($1,$2,'Ambato','Quito','09:00','ANT-QA')",
    [frequencyId, cooperativeId],
  );
  await pool.query(
    "INSERT INTO frequency_stops(frequency_id,position,place) VALUES($1,1,'Latacunga')",
    [frequencyId],
  );
  await pool.query(
    'INSERT INTO frequency_segment_prices(frequency_id,from_position,to_position,amount) VALUES($1,0,1,2.50),($1,1,2,3.75)',
    [frequencyId],
  );
  await pool.query(
    "INSERT INTO route_sheets(cooperative_id,bus_group_id,route_date) VALUES($1,$2,'2030-01-01')",
    [cooperativeId, busGroupId],
  );
  await pool.query('INSERT INTO payment_proofs(booking_id,cooperative_id) VALUES($1,$2)', [
    randomUUID(),
    cooperativeId,
  ]);
}
async function failDuringBookings(pool) {
  await pool.query(`CREATE SCHEMA qa_failure;
    CREATE FUNCTION qa_failure.stop_bookings() RETURNS event_trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_event_trigger_ddl_commands() WHERE object_identity LIKE '%bookings_proof_context_immutable%') THEN
        RAISE EXCEPTION 'Fallo DDL inyectado por QA';
      END IF;
    END $$;
    CREATE EVENT TRIGGER qa_fail_bookings ON ddl_command_end EXECUTE FUNCTION qa_failure.stop_bookings()`);
}

test('base vacía instala esquema real, omite ocultos/originales y no duplica al reintentar', async () => {
  await database(async ({ pool, url }) => {
    expect((await snapshot(pool)).data).toEqual({});
    await migrate(url);
    const names = (await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows.map(
      ({ name }) => name,
    );
    expect(names).toEqual(activeNames);
    for (const name of historicalNames) expect(names).not.toContain(name);
    expect(
      (
        await pool.query(
          "SELECT column_name FROM information_schema.columns WHERE table_name='bookings' AND column_name IN ('creation_request_key','proof_window_started_at','proof_reception_state')",
        )
      ).rows,
    ).toHaveLength(3);
    expect(
      (
        await pool.query(
          "SELECT tgname FROM pg_trigger WHERE tgname='bookings_proof_context_immutable'",
        )
      ).rows,
    ).toHaveLength(1);
    const before = await snapshot(pool);
    await expect(migrate(url)).resolves.toEqual([]);
    expect(await snapshot(pool)).toEqual(before);
    await downTo(pool, url, '1794000000000-payment-booking-identifiers');
    expect(
      (await pool.query("SELECT tgname FROM pg_trigger WHERE tgname='bus_seats_immutable'")).rows,
    ).toHaveLength(0);
    await migrate(url, 'down');
    expect(
      (
        await pool.query(
          "SELECT data_type FROM information_schema.columns WHERE table_name='payment_proofs' AND column_name='booking_id'",
        )
      ).rows[0].data_type,
    ).toBe('uuid');
    await migrate(url, 'down');
    expect(
      (await pool.query("SELECT to_regclass('booking_proof_receipt_results') AS name")).rows[0]
        .name,
    ).toBeNull();
    await migrate(url, 'down');
    expect((await pool.query("SELECT to_regclass('bookings') AS name")).rows[0].name).toBeNull();
    expect((await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows).toHaveLength(18);
    await migrate(url);
    expect(
      (await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows.map(({ name }) => name),
    ).toEqual(activeNames);
  });
});

test('copia de develop con datos conserva cada fila/definición y añade tablas nuevas', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 18));
    await seedDevelop(pool, true);
    expect(
      (await pool.query("SELECT count(*)::int n FROM bus_seats WHERE category='VIP'")).rows[0].n,
    ).toBe(1);
    const before = await snapshot(pool);
    expect(before.data.pgmigrations).toHaveLength(18);
    expect(before.data.bus_seats.length).toBeGreaterThan(0);
    await migrate(url);
    const after = await snapshot(pool);
    for (const [table, rows] of Object.entries(before.data)) {
      expect(comparableRows(table, after.data[table], after.data)).toEqual(
        table === 'pgmigrations' ? expect.arrayContaining(rows) : comparableRows(table, rows),
      );
    }
    expect(after.data.pgmigrations).toHaveLength(activeNames.length);
    expect(after.definitions).toEqual(
      expect.arrayContaining(comparableDefinitions(before.definitions)),
    );
    expect(
      Object.keys(after.data)
        .filter((table) => !Object.hasOwn(before.data, table))
        .sort(),
    ).toEqual([
      'advertising_contracts',
      'advertising_routes',
      'auth_email_actions',
      'auth_guest_buyers',
      'auth_guest_sessions',
      'auth_guest_verifications',
      'auth_password_reset_attempts',
      'booking_benefit_requests',
      'booking_benefit_reviews',
      'booking_guest_access_tokens',
      'booking_proof_receipt_results',
      'booking_seat_allocations',
      'booking_trip_locks',
      'bookings',
      'bus_catalog_entries',
      'bus_seat_type_assignments',
      'cooperative_logos',
      'cooperative_previous_logos',
      'customer_profiles',
      'place_cantons',
      'place_provinces',
      'route_sheet_bus_replacements',
      'route_sheet_renewals',
      'route_sheet_trip_bus_replacements',
      'route_sheet_trip_drivers',
      'route_sheet_trip_operations',
      'route_sheet_versions',
      'seat_layout_versions',
      'seat_layouts',
      'seat_types',
      'tickets',
    ]);
    expect(after.data.frequencies.map(({ row }) => JSON.parse(row))).toEqual([
      expect.objectContaining({
        origin: 'Ambato',
        destination: 'Quito',
        origin_canton_code: '1801',
        destination_canton_code: '1701',
        bus_group_id: expect.any(String),
      }),
    ]);
    expect(after.data.bookings).toEqual([]);
    expect(after.data.route_sheet_bus_replacements).toEqual([]);
    expect(after.data.customer_profiles).toEqual([]);
    expect(after.data.route_sheet_renewals).toEqual([]);
    expect(after.data.route_sheet_trip_bus_replacements).toEqual([]);
    expect(after.data.route_sheet_versions).toEqual([]);
    expect(after.data.tickets).toEqual([]);
  });
});

test.each([1, 2, 3])(
  'rechaza historial con %i originales aplicados sin cambiar nada',
  async (count) => {
    await database(async ({ pool, url }) => {
      await rawRun(url, historicalNames.slice(0, count));
      const before = await snapshot(pool);
      await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_HISTORY_UNSUPPORTED' });
      await expect(migrate(url, 'down')).rejects.toMatchObject({
        code: 'MIGRATION_HISTORY_UNSUPPORTED',
      });
      expect(await snapshot(pool)).toEqual(before);
    });
  },
);

test('rechaza un hueco real del historial antes de DDL, sin reparar ni borrar filas', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, [activeNames[1]]);
    const before = await snapshot(pool);
    await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_HISTORY_UNEXPECTED' });
    expect(await snapshot(pool)).toEqual(before);
  });
});

test('rechaza entrada desconocida generada por el runner, sin escribir historial a mano', async () => {
  await database(async ({ pool, url }) => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'catalog-migration-'));
    try {
      await writeFile(
        path.join(directory, '1793900000000-unexpected.js'),
        "exports.up = pgm => pgm.createTable('qa_unknown', { id: 'integer' });",
      );
      await worker(url, 'fixture', { directory });
      const before = await snapshot(pool);
      await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_HISTORY_UNEXPECTED' });
      expect(await snapshot(pool)).toEqual(before);
    } finally {
      // Verificar la ruta absoluta del directorio exclusivo antes de borrarlo.
      const resolved = path.resolve(directory);
      if (
        path.dirname(resolved) !== path.resolve(os.tmpdir()) ||
        !path.basename(resolved).startsWith('catalog-migration-')
      ) {
        throw new Error('Ruta de fixture QA inesperada.');
      }
      await rm(resolved, { recursive: true, force: true });
    }
  });
});

test('rechaza tablas sin historial y objetos de Reservas sin su registro activo', async () => {
  await database(async ({ pool, url }) => {
    await pool.query('CREATE TABLE qa_existing(id integer)');
    const first = await snapshot(pool);
    await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_HISTORY_UNEXPECTED' });
    expect(await snapshot(pool)).toEqual(first);
  });
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 18));
    await pool.query('CREATE TABLE bookings(id text)');
    const before = await snapshot(pool);
    await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_HISTORY_UNEXPECTED' });
    expect(await snapshot(pool)).toEqual(before);
  });
});

test.each([false, true])(
  'fallo durante DDL revierte esquema e historial; base develop=%s',
  async (withDevelop) => {
    await database(async ({ pool, url }) => {
      if (withDevelop) {
        await rawRun(url, activeNames.slice(0, 18));
        await seedDevelop(pool);
      }
      await failDuringBookings(pool);
      const before = await snapshot(pool);
      await expect(migrate(url)).rejects.toThrow('Fallo DDL inyectado por QA');
      expect(await snapshot(pool)).toEqual(before);
      expect((await pool.query("SELECT to_regclass('bookings') AS name")).rows[0].name).toBeNull();
      await pool.query('DROP EVENT TRIGGER qa_fail_bookings; DROP SCHEMA qa_failure CASCADE');
      await expect(migrate(url)).resolves.toHaveLength(
        withDevelop ? activeNames.length - 18 : activeNames.length,
      );
    });
  },
);

test('el bloqueo compartido impide validar mientras otro migrador tiene autoridad', async () => {
  await database(async ({ pool, url }) => {
    const lockId = await worker(url, 'lockId');
    const holder = await pool.connect();
    try {
      await holder.query('SELECT pg_advisory_lock($1)', [lockId]);
      const before = await snapshot(pool);
      await expect(migrate(url)).rejects.toMatchObject({ code: 'MIGRATION_LOCKED' });
      expect(await snapshot(pool)).toEqual(before);
    } finally {
      await holder.query('SELECT pg_advisory_unlock($1)', [lockId]);
      holder.release();
    }
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length);
  });
});

test('historial legítimo vacío tras down conserva su índice interno y permite reaplicar', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 1));
    await migrate(url, 'down');
    expect((await pool.query('SELECT * FROM pgmigrations')).rows).toEqual([]);
    expect((await pool.query("SELECT to_regclass('pgmigrations_pkey') AS name")).rows[0].name).toBe(
      'pgmigrations_pkey',
    );
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length);
    expect(
      (await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows.map(({ name }) => name),
    ).toEqual(activeNames);
  });
});

test('también actualiza la base anterior de 17 migraciones conservando sus filas', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 17));
    await seedDevelop(pool);
    const before = await snapshot(pool);
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 17);
    const after = await snapshot(pool);
    for (const [table, rows] of Object.entries(before.data)) {
      expect(comparableRows(table, after.data[table], after.data)).toEqual(
        table === 'pgmigrations' ? expect.arrayContaining(rows) : comparableRows(table, rows),
      );
    }
    expect(after.data.pgmigrations).toHaveLength(activeNames.length);
    const categoryCheck = await pool.query(
      "SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname='bus_seats_category_check'",
    );
    expect(categoryCheck.rows[0].definition).toContain('VIP');
    expect(
      (await pool.query("SELECT count(*)::int n FROM bus_seats WHERE category='VIP'")).rows[0].n,
    ).toBe(0);
  });
});

test('actualiza develop con Reservas existentes sin perder plazos ni ocupaciones', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 19));
    await seedDevelop(pool, true);
    await pool.query("INSERT INTO booking_trip_locks VALUES('coop-upgrade','trip-upgrade')");
    for (const [id, reception] of [
      ['pending-upgrade', 'NOT_RECEIVED'],
      ['received-upgrade', 'RECEIVED'],
      ['legacy-upgrade', 'UNKNOWN'],
    ]) {
      const known = reception !== 'UNKNOWN';
      const received = reception === 'RECEIVED';
      await pool.query(
        `INSERT INTO bookings(id,cooperative_id,trip_id,owner_id,from_position,to_position,status,summary,
          base_price_cents,discount_cents,total_price_cents,created_at,expires_at,
          proof_window_started_at,proof_window_seconds,proof_reception_state,accepted_proof_id,proof_received_at)
        VALUES($1,'coop-upgrade','trip-upgrade','owner-upgrade',0,1,'PENDING_PAYMENT',$2,
          100,0,100,'2026-11-03T14:00:00Z','2026-11-03T14:05:00Z',$3,$4,$5,$6,$7)`,
        [
          id,
          { passengers: [{ seatId: 'seat-' + id }], totalPriceCents: 100 },
          known ? '2026-11-03T14:00:00Z' : null,
          known ? 300 : null,
          reception,
          received ? 'proof-upgrade' : null,
          received ? '2026-11-03T14:01:00Z' : null,
        ],
      );
      await pool.query(
        `INSERT INTO booking_seat_allocations VALUES($1,'coop-upgrade','trip-upgrade',$2,0,1,'RESERVED',true)`,
        [id, 'seat-' + id],
      );
    }
    const before = await snapshot(pool);
    expect(before.data.pgmigrations).toHaveLength(19);
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 19);
    const after = await snapshot(pool);
    for (const [table, rows] of Object.entries(before.data)) {
      if (table === 'bookings') {
        const oldRows = rows.map(({ row }) => {
          const booking = JSON.parse(row);
          delete booking.sold_at;
          delete booking.rejected_at;
          delete booking.rejection_justification;
          delete booking.rejected_by;
          return booking;
        });
        const updatedRows = after.data.bookings.map(({ row }) => {
          const booking = JSON.parse(row);
          expect(booking.expired_at).toBeNull();
          expect(booking.guest_contact_email).toBeNull();
          expect(booking.sold_by).toBeNull();
          expect(booking.cash_receipt_id).toBeNull();
          expect(booking).toMatchObject({ vip_surcharge_cents: 0, rounding_adjustment_cents: 0 });
          delete booking.expired_at;
          delete booking.vip_surcharge_cents;
          delete booking.rounding_adjustment_cents;
          delete booking.guest_contact_email;
          delete booking.sold_by;
          delete booking.cash_receipt_id;
          delete booking.sold_at;
          delete booking.rejected_at;
          delete booking.rejection_justification;
          delete booking.rejected_by;
          return booking;
        });
        expect(updatedRows).toEqual(oldRows);
      } else {
        expect(comparableRows(table, after.data[table], after.data)).toEqual(
          table === 'pgmigrations' ? expect.arrayContaining(rows) : comparableRows(table, rows),
        );
      }
    }
    expect(after.data.pgmigrations).toHaveLength(activeNames.length);
    expect(after.data.booking_proof_receipt_results).toEqual([]);
    expect(after.data.booking_seat_allocations).toHaveLength(3);
    await expect(migrate(url)).resolves.toEqual([]);
    expect(await snapshot(pool)).toEqual(after);
  });
});

async function seedProofOutbox(pool) {
  await seedDevelop(pool, true);
  await pool.query(`UPDATE payment_proofs SET status='UPLOADED', file_key='qa-private-key',
    original_file_name='qa.pdf',media_type='application/pdf',file_size_bytes=16,uploaded_at='2026-11-03T14:01:00Z'`);
  await pool.query(`INSERT INTO payment_proof_notification_outbox(payment_proof_id,booking_id)
    SELECT id,booking_id FROM payment_proofs`);
}
async function expectBookingIdType(pool, expected) {
  const { rows } = await pool.query(`SELECT table_name,data_type FROM information_schema.columns
    WHERE table_schema='public' AND table_name IN ('payment_proofs','payment_proof_notification_outbox')
    AND column_name='booking_id' ORDER BY table_name`);
  expect(rows).toHaveLength(2);
  expect(rows.every((row) => row.data_type === expected)).toBe(true);
}
function comparableRows(table, rows, data) {
  if (table === 'frequency_stops')
    return rows.map(({ row }) => {
      const value = JSON.parse(row);
      if ('canton_code' in value && value.place === 'Latacunga')
        expect(value.canton_code).toBe('0501');
      delete value.canton_code;
      return { row: JSON.stringify(value) };
    });
  // CRF-000041: el horario nuevo queda pendiente explícitamente en datos históricos.
  if (table === 'frequencies')
    return rows.map(({ row }) => {
      const value = JSON.parse(row);
      if ('schedule' in value) expect(value.schedule).toBeNull();
      delete value.schedule;
      delete value.origin_canton_code;
      delete value.destination_canton_code;
      if ('bus_group_id' in value) {
        const groups = data.bus_groups
          .map(({ row }) => JSON.parse(row))
          .filter((group) => group.cooperative_id === value.cooperative_id);
        expect(groups).toHaveLength(1);
        expect(value.bus_group_id).toBe(groups[0].id);
        delete value.bus_group_id;
      }
      return { row: JSON.stringify(value) };
    });
  // FLEET-11: los buses existentes se actualizan como activos; la columna nueva no altera la fila.
  if (table === 'buses')
    return rows.map(({ row }) => {
      const value = JSON.parse(row);
      if ('status' in value) expect(value.status).toBe('ACTIVE');
      delete value.status;
      // CRF-000053: la migración no inventa marca/modelo para buses existentes.
      if ('chassis_option_id' in value) expect(value.chassis_option_id).toBeNull();
      if ('chassis_option' in value) expect(value.chassis_option).toBeNull();
      delete value.chassis_option_id;
      delete value.chassis_option;
      return { row: JSON.stringify(value) };
    });
  // CRF-000059: las cooperativas históricas reciben ACTIVE al instalar la columna nueva.
  // CRF-000060: el perfil visual queda vacío en las cooperativas existentes.
  if (table === 'cooperatives')
    return rows.map(({ row }) => {
      const value = JSON.parse(row);
      if ('status' in value) expect(value.status).toBe('ACTIVE');
      delete value.status;
      for (const column of ['description', 'primary_color', 'secondary_color']) {
        if (column in value) expect(value[column]).toBeNull();
        delete value[column];
      }
      return { row: JSON.stringify(value) };
    });
  if (table !== 'payment_proofs') return rows;
  return rows.map(({ row }) => {
    const value = JSON.parse(row);
    delete value.rejected_at;
    delete value.rejected_by;
    delete value.rejection_justification;
    delete value.upload_authorized_by;
    delete value.upload_authorized_at;
    return { row: JSON.stringify(value) };
  });
}
// CRF-000030: los CHECK de users admiten DRIVER como rol de cooperativa, después de CLERK.
function comparableDefinitions(entries) {
  return entries
    .filter(
      (entry) =>
        !(
          (entry.kind === 'column' &&
            entry.object === 'payment_proofs' &&
            entry.detail.startsWith('rejected_')) ||
          (entry.kind === 'constraint' && ['bookings', 'payment_proofs'].includes(entry.object))
        ),
    )
    .map((entry) =>
      entry.kind === 'constraint' && entry.object === 'users' && entry.detail.includes("'CLERK'")
        ? {
            ...entry,
            detail: entry.detail.replace("'CLERK'::text", "'CLERK'::text, 'DRIVER'::text"),
          }
        : entry,
    )
    .map((entry) =>
      entry.kind === 'constraint' &&
      entry.object === 'bus_seats' &&
      entry.detail.includes('category')
        ? {
            ...entry,
            detail: entry.detail.replace("'VIP'::text]", "'VIP'::text, 'ACCESSIBLE'::text]"),
          }
        : entry.kind === 'column' &&
            ['payment_proofs', 'payment_proof_notification_outbox'].includes(entry.object) &&
            entry.detail.startsWith('booking_id:uuid:')
          ? { ...entry, detail: entry.detail.replace('booking_id:uuid:', 'booking_id:text:') }
          : entry,
    );
}
test('actualiza las 20 migraciones de develop con comprobante/outbox y revierte UUID sin perder filas', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 20));
    await seedProofOutbox(pool);
    const before = await snapshot(pool);
    await expectBookingIdType(pool, 'uuid');
    expect(before.data.pgmigrations).toHaveLength(20);
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 20);
    await expectBookingIdType(pool, 'text');
    const after = await snapshot(pool);
    for (const [table, rows] of Object.entries(before.data)) {
      expect(comparableRows(table, after.data[table], after.data)).toEqual(
        table === 'pgmigrations' ? expect.arrayContaining(rows) : comparableRows(table, rows),
      );
    }
    expect(after.data.pgmigrations).toHaveLength(activeNames.length);
    await expect(migrate(url)).resolves.toEqual([]);
    expect(await snapshot(pool)).toEqual(after);
    await migrate(url, 'down');
    expect(
      (await pool.query("SELECT tgname FROM pg_trigger WHERE tgname='bus_seats_immutable'")).rows,
    ).toHaveLength(1);
    await expectBookingIdType(pool, 'text');
    await downTo(pool, url, activeNames[19]);
    await expectBookingIdType(pool, 'uuid');
    expect(await snapshot(pool)).toEqual(before);
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 20);
    await expectBookingIdType(pool, 'text');
  });
});
test.each(['reserva opaca/2026:á', 'ABCDEFAB-0000-4000-8000-000000000001'])(
  'down rechaza sin cambios la identidad no canónica %s',
  async (id) => {
    await database(async ({ pool, url }) => {
      await migrate(url);
      // La reversión que se prueba es la de identificadores de Pagos.
      await downTo(pool, url, '1794000000000-payment-booking-identifiers');
      await seedProofOutbox(pool);
      await pool.query('UPDATE payment_proofs SET booking_id=$1', [id]);
      await pool.query('UPDATE payment_proof_notification_outbox SET booking_id=$1', [id]);
      const before = await snapshot(pool);
      await expect(migrate(url, 'down')).rejects.toMatchObject({ code: '23514' });
      expect(await snapshot(pool)).toEqual(before);
      await expectBookingIdType(pool, 'text');
      expect(before.data.pgmigrations).toHaveLength(21);
      for (const table of ['payment_proofs', 'payment_proof_notification_outbox']) {
        for (const invalid of ['', '   ']) {
          await expect(
            pool.query(`UPDATE ${table} SET booking_id=$1`, [invalid]),
          ).rejects.toMatchObject({ code: '23514' });
          expect(await snapshot(pool)).toEqual(before);
        }
      }
    });
  },
);
test('fallo DDL en la segunda tabla revierte los dos tipos y el historial', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 20));
    await seedProofOutbox(pool);
    const before = await snapshot(pool);
    await pool.query(`CREATE SCHEMA qa_opaque_failure;
      CREATE FUNCTION qa_opaque_failure.stop_second() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN
        IF EXISTS(SELECT 1 FROM pg_event_trigger_ddl_commands() WHERE command_tag='ALTER TABLE'
          AND object_identity='public.payment_proof_notification_outbox') THEN
          RAISE EXCEPTION 'Fallo QA en segunda tabla'; END IF; END $$;
      CREATE EVENT TRIGGER qa_fail_opaque ON ddl_command_end EXECUTE FUNCTION qa_opaque_failure.stop_second()`);
    try {
      await expect(migrate(url)).rejects.toThrow();
      expect(await snapshot(pool)).toEqual(before);
      await expectBookingIdType(pool, 'uuid');
    } finally {
      await pool.query('DROP EVENT TRIGGER qa_fail_opaque; DROP SCHEMA qa_opaque_failure CASCADE');
    }
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 20);
    await expectBookingIdType(pool, 'text');
  });
});

// develop ya tiene identificadores opacos; Fleet debe añadirse después, sin reescribir su historial.
test('actualiza las 21 migraciones actuales de develop y conserva identidades opacas al revertir Fleet', async () => {
  await database(async ({ pool, url }) => {
    await rawRun(url, activeNames.slice(0, 21));
    await seedProofOutbox(pool);
    const opaque = 'reserva opaca/2026:á';
    await pool.query('UPDATE payment_proofs SET booking_id=$1', [opaque]);
    await pool.query('UPDATE payment_proof_notification_outbox SET booking_id=$1', [opaque]);
    const before = await snapshot(pool);
    expect(before.data.pgmigrations).toHaveLength(21);
    await expectBookingIdType(pool, 'text');
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 21);
    const after = await snapshot(pool);
    expect(after.data.pgmigrations).toHaveLength(activeNames.length);
    for (const [table, rows] of Object.entries(before.data)) {
      expect(comparableRows(table, after.data[table], after.data)).toEqual(
        table === 'pgmigrations' ? expect.arrayContaining(rows) : comparableRows(table, rows),
      );
    }
    expect(after.definitions).toEqual(
      expect.arrayContaining(comparableDefinitions(before.definitions)),
    );
    await expect(pool.query('UPDATE bus_seats SET offered=NOT offered')).rejects.toMatchObject({
      code: '23001',
    });
    await downTo(pool, url, activeNames[20]);
    expect(await snapshot(pool)).toEqual(before);
    await expectBookingIdType(pool, 'text');
    await expect(migrate(url)).resolves.toHaveLength(activeNames.length - 21);
    await expect(pool.query('DELETE FROM bus_seats')).rejects.toMatchObject({ code: '23001' });
  });
});

test('down de estado de cooperativa rechaza INACTIVE y conserva datos y esquema', async () => {
  await database(async ({ pool, url }) => {
    await migrate(url);
    // CRF-000060 se aplica después: se revierte primero para que el estado sea la última migración.
    await downTo(pool, url, '1794450000000-cooperative-status');
    const cooperativeId = randomUUID();
    await pool.query(
      "INSERT INTO cooperatives(id,name,ruc,status) VALUES($1,'Cooperativa inactiva','1791000013001','INACTIVE')",
      [cooperativeId],
    );
    const before = await snapshot(pool);

    await expect(migrate(url, 'down')).rejects.toThrow();
    expect(await snapshot(pool)).toEqual(before);
    expect(
      (await pool.query('SELECT id,status FROM cooperatives WHERE id=$1', [cooperativeId])).rows,
    ).toEqual([{ id: cooperativeId, status: 'INACTIVE' }]);

    await pool.query("UPDATE cooperatives SET status='ACTIVE' WHERE id=$1", [cooperativeId]);
    await migrate(url, 'down');
    expect(
      (
        await pool.query(
          "SELECT 1 FROM information_schema.columns WHERE table_name='cooperatives' AND column_name='status'",
        )
      ).rows,
    ).toEqual([]);
    expect(
      (await pool.query('SELECT id,name FROM cooperatives WHERE id=$1', [cooperativeId])).rows,
    ).toEqual([{ id: cooperativeId, name: 'Cooperativa inactiva' }]);
  });
});

test('CRF-000065 actualiza el prefijo de develop con C-05 sin reordenar su historial', async () => {
  await database(async ({ pool, url }) => {
    // CRF-000030 registra después sus dos migraciones del chofer, que también se aplican aquí.
    const developNames = activeNames.slice(0, -5);
    expect(developNames.at(-1)).toBe('1794580000000-route-rotation-bus-day');
    await rawRun(url, developNames);
    const before = (await pool.query('SELECT id,name FROM pgmigrations ORDER BY id')).rows;
    await migrate(url);
    const after = (await pool.query('SELECT id,name FROM pgmigrations ORDER BY id')).rows;
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.map((row) => row.name)).toEqual(activeNames);
    expect(after.slice(before.length).map((row) => row.name)).toEqual([
      '1794590000000-advertising-contracts',
      '1794600000000-advertising-agreement-reference',
      '1794610000000-advertising-planned-routes',
      '1794620000000-driver-role',
      '1794630000000-trip-driver-operations',
    ]);
  });
});

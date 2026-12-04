const { randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const { Pool } = require('pg');
const { activeNames } = require('../../../scripts/migration-catalog');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { testPool } = require('../../helpers/database');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const execute = promisify(execFile);
async function worker(url, action, input = {}) {
  const { stdout } = await execute(
    process.execPath,
    [path.join(__dirname, '../../helpers/migration-worker.js'), action, JSON.stringify(input)],
    { env: { ...process.env, DATABASE_URL: url } },
  );
  const response = JSON.parse(stdout);
  if (response.error)
    throw Object.assign(new Error(response.error.message), { code: response.error.code });
  return response.result;
}
test('upgrade desde develop conserva bus inactivo, asientos y migraciones de caja antes de añadir tipos', async () => {
  const admin = testPool();
  const name = 'seat_upgrade_' + randomUUID().replaceAll('-', '') + '_test';
  const url = new URL(assertTestDatabase());
  url.pathname = '/' + name;
  let pool,
    created = false;
  try {
    await admin.query('CREATE DATABASE ' + name);
    created = true;
    pool = new Pool({ connectionString: url.href });
    const target = '1794410000000-cooperative-seat-types';
    const position = activeNames.indexOf(target);
    expect(position).toBeGreaterThan(0);
    const developNames = activeNames.slice(0, position);
    const pendingNames = activeNames.slice(position);
    expect(developNames.at(-1)).toBe('1794400000000-custom-seat-layouts');
    expect(pendingNames[0]).toBe(target);
    await worker(url.href, 'raw', { names: developNames });
    const fixtures = await fleetFixtures(pool);
    const repository = new PgBusRepository(pool);
    const bus = await repository.create(
      busRequest({ ...fixtures.first, data: { vipSeatKeys: ['deck-1-0-0'] } }),
    );
    await repository.updateStatus(bus.id, fixtures.first.cooperativeId, 'INACTIVE');
    const beforeBus = (await pool.query('SELECT * FROM buses ORDER BY id')).rows;
    const beforeSeats = (await pool.query('SELECT * FROM bus_seats ORDER BY id')).rows;
    expect(await worker(url.href, 'migrate')).toHaveLength(pendingNames.length);
    expect(
      (await pool.query('SELECT name FROM pgmigrations ORDER BY run_on,id')).rows.map(
        (row) => row.name,
      ),
    ).toEqual(activeNames);
    expect((await pool.query('SELECT * FROM buses ORDER BY id')).rows).toEqual(beforeBus);
    expect((await pool.query('SELECT * FROM bus_seats ORDER BY id')).rows).toEqual(beforeSeats);
    const seats = (await repository.listSeats(bus.id, fixtures.first.cooperativeId)).seats;
    expect(seats.find((seat) => seat.category === 'VIP').seatType.name).toBe('VIP');
    expect(
      seats
        .filter((seat) => seat.category === 'NORMAL')
        .every((seat) => seat.seatType.name === 'Normal'),
    ).toBe(true);
    for (const name of [...pendingNames].reverse()) {
      expect(
        (await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC LIMIT 1')).rows[0].name,
      ).toBe(name);
      await worker(url.href, 'migrate', { direction: 'down' });
    }
    expect((await pool.query('SELECT * FROM buses ORDER BY id')).rows).toEqual(beforeBus);
    expect(
      (await pool.query('SELECT name FROM pgmigrations ORDER BY run_on,id')).rows.map(
        (row) => row.name,
      ),
    ).toEqual(developNames);
    expect(await worker(url.href, 'migrate')).toHaveLength(pendingNames.length);
  } finally {
    await pool?.end();
    if (created) {
      if (!/^seat_upgrade_[a-f0-9]{32}_test$/.test(name)) throw new Error('Base QA inválida');
      await admin.query('DROP DATABASE ' + name);
    }
    await admin.end();
  }
});

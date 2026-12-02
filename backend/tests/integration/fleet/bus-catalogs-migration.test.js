const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { activeNames } = require('../../../scripts/migration-catalog');
const { fleetFixtures, busRequest } = require('../../helpers/fleet-bus');
const PgBusRepository = require('../../../src/modules/fleet/infrastructure/pg-bus.repository');
const {
  PgBusCatalogRepository,
} = require('../../../src/modules/fleet/infrastructure/pg-bus-catalog.repository');
const execute = promisify(execFile);
async function worker(url, action, input) {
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
test('actualiza develop sin inventar modelos; down sin asignaciones preserva buses y down con asignaciones se protege', async () => {
  const original = assertTestDatabase();
  const admin = new Pool({ connectionString: original });
  const name = 'c53_' + randomUUID().replaceAll('-', '') + '_test';
  const url = new URL(original);
  url.pathname = '/' + name;
  let pool;
  try {
    await admin.query('CREATE DATABASE ' + name);
    pool = new Pool({ connectionString: url.href });
    const target = '1794430000000-bus-catalogs';
    const position = activeNames.indexOf(target);
    expect(position).toBeGreaterThan(0);
    await worker(url.href, 'raw', { names: activeNames.slice(0, position) });
    const fixtures = await fleetFixtures(pool);
    const buses = new PgBusRepository(pool);
    const legacy = await buses.create(busRequest(fixtures.first));
    const before = (await pool.query('SELECT * FROM buses WHERE id=$1', [legacy.id])).rows[0];
    await worker(url.href, 'migrate', { direction: 'up' });
    const after = (await pool.query('SELECT * FROM buses WHERE id=$1', [legacy.id])).rows[0];
    expect(after).toEqual({ ...before, chassis_option_id: null, chassis_option: null });
    const reverted = await worker(url.href, 'downThrough', { target });
    expect(reverted.ok).toBe(true);
    expect(reverted.steps.at(-1).migration).toBe(target);
    expect((await pool.query('SELECT * FROM buses WHERE id=$1', [legacy.id])).rows[0]).toEqual(
      before,
    );
    await worker(url.href, 'migrate', { direction: 'up' });
    const catalog = new PgBusCatalogRepository(pool);
    await catalog.create('BRAND', { name: 'Marca de prueba', nameKey: 'marca de prueba' });
    const option = await catalog.create('CHASSIS', { name: 'Modelo QA', nameKey: 'modelo qa' });
    await buses.create(
      busRequest({
        ...fixtures.first,
        chassisOptionId: option.id,
        data: { plate: 'XYZ-1234', vin: 'OTRO', unitNumber: 2 },
      }),
    );
    const last = (await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC')).rows;
    const above = last.slice(
      0,
      last.findIndex(({ name }) => name === target),
    );
    if (above.length) {
      const report = await worker(url.href, 'downThrough', { target: above.at(-1).name });
      expect(report.ok).toBe(true);
    }
    expect(
      (await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC LIMIT 1')).rows[0].name,
    ).toBe(target);
    await expect(worker(url.href, 'migrate', { direction: 'down' })).rejects.toThrow();
    expect(
      (await pool.query('SELECT chassis_option FROM buses WHERE chassis_option_id=$1', [option.id]))
        .rows,
    ).toEqual([{ chassis_option: 'Modelo QA' }]);
  } finally {
    if (pool) await pool.end();
    await admin.query('DROP DATABASE IF EXISTS ' + name + ' WITH (FORCE)');
    await admin.end();
  }
});

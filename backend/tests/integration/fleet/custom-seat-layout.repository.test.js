const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { assertTestDatabase } = require('../../../scripts/test-database');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const executeFile = promisify(execFile);
async function migrate(databaseUrl, direction = 'up') {
  const { stdout } = await executeFile(
    process.execPath,
    [
      path.join(__dirname, '../../helpers/migration-worker.js'),
      'migrate',
      JSON.stringify({ direction }),
    ],
    { env: { ...process.env, DATABASE_URL: databaseUrl } },
  );
  const response = JSON.parse(stdout);
  if (response.error)
    throw Object.assign(new Error(response.error.message), { code: response.error.code });
  return response.result;
}
const PgSeatLayoutRepository = require('../../../src/modules/fleet/infrastructure/pg-seat-layout.repository');
const { customSeatLayout } = require('../../../src/modules/fleet/domain/custom-seat-layout');
const {
  createBaseSeatLayouts,
} = require('../../../src/modules/fleet/infrastructure/seat-layout-bases');
let admin, pool, url, databaseName, first, second, repository;
const definition = () => ({ name: 'Dos pisos privados', decks: createBaseSeatLayouts()[1].decks });
beforeAll(async () => {
  const base = assertTestDatabase();
  admin = new Pool({ connectionString: base });
  databaseName = 'crf51_' + randomUUID().replaceAll('-', '') + '_test';
  await admin.query('CREATE DATABASE ' + databaseName);
  const parsed = new URL(base);
  parsed.pathname = '/' + databaseName;
  url = parsed.href;
  await migrate(url);
  pool = new Pool({ connectionString: url });
  repository = new PgSeatLayoutRepository(pool);
});
beforeEach(async () => {
  await migrate(url);
  await pool.query('TRUNCATE cooperatives CASCADE');
  const { rows } = await pool.query(
    "INSERT INTO cooperatives(name,ruc) VALUES('QA A','0011111111111'),('QA B','0022222222222') RETURNING id",
  );
  first = rows[0].id;
  second = rows[1].id;
});
afterAll(async () => {
  if (pool) await pool.end();
  if (admin) {
    if (/^crf51_[a-f0-9]{32}_test$/.test(databaseName))
      await admin.query('DROP DATABASE ' + databaseName);
    await admin.end();
  }
});
test('persiste dos pisos, versiones históricas y aislamiento de lectura', async () => {
  const one = customSeatLayout(definition(), randomUUID(), 1);
  await repository.save(one, first, 0);
  const two = customSeatLayout({ ...definition(), name: 'Versión nueva' }, one.id, 2);
  await repository.save(two, first, 1);
  expect(await repository.find(one.id, first)).toEqual(two);
  expect(await repository.find(one.id, first, 1)).toEqual(one);
  expect(await repository.find(one.id, second, 1)).toBeNull();
  expect(await repository.list(second)).toEqual([]);
  expect(await repository.list(first)).toEqual([two]);
});
test('dos escritores con la misma versión producen un ganador sin perder historial', async () => {
  const one = customSeatLayout(definition(), randomUUID(), 1);
  await repository.save(one, first, 0);
  const two = customSeatLayout(definition(), one.id, 2);
  const results = await Promise.all([
    repository.save(two, first, 1),
    repository.save(two, first, 1),
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(
    (await pool.query('SELECT version FROM seat_layout_versions ORDER BY version')).rows,
  ).toEqual([{ version: 1 }, { version: 2 }]);
});
test('la FK impide versiones cruzadas y una escritura inválida se revierte por completo', async () => {
  const one = customSeatLayout(definition(), randomUUID(), 1);
  await repository.save(one, first, 0);
  await expect(
    pool.query(
      'INSERT INTO seat_layout_versions(layout_id,cooperative_id,version,layout) VALUES($1,$2,2,$3)',
      [one.id, second, JSON.stringify({ ...one, version: 2 })],
    ),
  ).rejects.toMatchObject({ code: '23503' });
  const invalid = { ...one, id: randomUUID(), version: 0 };
  await expect(repository.save(invalid, first, 0)).rejects.toBeDefined();
  expect((await pool.query('SELECT id FROM seat_layouts')).rows).toEqual([{ id: one.id }]);
});
// La reversión bajo prueba es la de plantillas, aunque existan migraciones posteriores.
async function prepareLayoutDown() {
  const target = '1794400000000-custom-seat-layouts';
  let latest;
  do {
    latest = (
      await pool.query('SELECT name FROM pgmigrations ORDER BY run_on DESC,id DESC LIMIT 1')
    ).rows[0].name;
    if (latest !== target) await migrate(url, 'down');
  } while (latest !== target);
  expect(latest).toBe(target);
}
test('down rechaza perder diseños guardados y conserva datos e historial', async () => {
  const one = customSeatLayout(definition(), randomUUID(), 1);
  await repository.save(one, first, 0);
  await prepareLayoutDown();
  const before = (await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows;
  await expect(migrate(url, 'down')).rejects.toMatchObject({ code: 'P0001' });
  expect(await repository.find(one.id, first)).toEqual(one);
  expect((await pool.query('SELECT name FROM pgmigrations ORDER BY id')).rows).toEqual(before);
});
test('down vacío y reaplicación preservan las cooperativas y las migraciones previas', async () => {
  await prepareLayoutDown();
  const before = (await pool.query('SELECT * FROM cooperatives ORDER BY id')).rows;
  await migrate(url, 'down');
  expect((await pool.query("SELECT to_regclass('seat_layouts') AS name")).rows[0].name).toBeNull();
  await migrate(url);
  expect((await pool.query('SELECT * FROM cooperatives ORDER BY id')).rows).toEqual(before);
  expect(await repository.list(first)).toEqual([]);
});

const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { Pool } = require('pg');
const { activeNames } = require('../../scripts/migration-catalog');
const { assertTestDatabase } = require('../../scripts/test-database');
const { testPool } = require('../helpers/database');
let pool, admin, databaseUrl;
let created = false;
const databaseName = 'migration_cycle_' + randomUUID().replaceAll('-', '') + '_test';
const migrationNames = [...activeNames];
// La reversión de toda la cadena se comprueba en una base vacía propia, no sobre los datos de otras suites.
function runMigration(direction = 'up') {
  execFileSync(process.execPath, [path.join(__dirname, '../../scripts/migrate.js'), direction], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}
beforeAll(async () => {
  const url = new URL(assertTestDatabase());
  admin = testPool();
  await admin.query('CREATE DATABASE ' + databaseName);
  created = true;
  url.pathname = '/' + databaseName;
  databaseUrl = url.href;
  pool = new Pool({ connectionString: databaseUrl });
  runMigration();
});
afterAll(async () => {
  try {
    if (pool) await pool.end();
    if (created) {
      if (!/^migration_cycle_[a-f0-9]{32}_test$/.test(databaseName))
        throw new Error('Base QA inválida.');
      await admin.query('DROP DATABASE ' + databaseName);
    }
  } finally {
    if (admin) await admin.end();
  }
});
test('migraciones reversibles y reaplicación sin duplicados en PostgreSQL', async () => {
  expect(migrationNames.length).toBeGreaterThanOrEqual(2);
  const before = await pool.query('SELECT name FROM pgmigrations ORDER BY name');
  expect(before.rows.map((row) => row.name)).toEqual(migrationNames);
  for (const name of [...migrationNames].reverse()) {
    const current = await pool.query('SELECT name FROM pgmigrations ORDER BY name DESC LIMIT 1');
    expect(current.rows[0].name).toBe(name);
    runMigration('down');
  }
  const result = await pool.query("SELECT to_regclass('infrastructure_checks') AS table_name");
  expect(result.rows[0].table_name).toBeNull();
  expect((await pool.query('SELECT * FROM pgmigrations')).rows).toHaveLength(0);
  runMigration();
  runMigration();
  const migrated = await pool.query('SELECT name FROM pgmigrations ORDER BY name');
  expect(migrated.rows.map((row) => row.name)).toEqual(migrationNames);
  expect(new Set(migrated.rows.map((row) => row.name)).size).toBe(migrationNames.length);
});

test('la migración de frecuencias exige un grupo por cooperativa aunque haya varias frecuencias', async () => {
  const migrationIndex = migrationNames.findIndex((name) =>
    name.endsWith('-link-frequencies-to-bus-groups'),
  );
  expect(migrationIndex).toBeGreaterThanOrEqual(0);
  for (const name of migrationNames.slice(migrationIndex).reverse()) {
    const current = await pool.query('SELECT name FROM pgmigrations ORDER BY name DESC LIMIT 1');
    expect(current.rows[0].name).toBe(name);
    runMigration('down');
  }

  const cooperativeId = randomUUID();
  const groupId = randomUUID();
  await pool.query('INSERT INTO cooperatives (id, name, ruc) VALUES ($1, $2, $3)', [
    cooperativeId,
    'Cooperativa QA de frecuencias',
    '1790016919001',
  ]);
  await pool.query(
    `INSERT INTO frequencies (cooperative_id, origin, destination, departure_time, ant_resolution_number)
     VALUES ($1, 'Ambato', 'Quito', '08:00', 'QA-1'),
            ($1, 'Ambato', 'Quito', '09:00', 'QA-2')`,
    [cooperativeId],
  );
  async function expectAmbiguous() {
    const result = execFileSync(
      process.execPath,
      [
        '-e',
        `require(process.argv[1]).migrate(process.env.DATABASE_URL)
          .catch((error) => process.stdout.write(error.code + ': ' + error.message))`,
        path.join(__dirname, '../../scripts/migrate.js'),
      ],
      { env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8', stdio: 'pipe' },
    );
    expect(result).toMatch(/^P0001: .*debe existir exactamente un grupo de buses/);
    const { rows } = await pool.query('SELECT name FROM pgmigrations ORDER BY name');
    expect(rows.map(({ name }) => name)).toEqual(migrationNames.slice(0, migrationIndex));
    const column = await pool.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema='public' AND table_name='frequencies' AND column_name='bus_group_id'`,
    );
    expect(column.rows).toHaveLength(0);
  }
  await expectAmbiguous();
  await pool.query(
    `INSERT INTO bus_groups (id, cooperative_id, name, category)
     VALUES ($1, $2, 'Grupo QA', 'CANTONAL'), ($3, $2, 'Otro grupo QA', 'CANTONAL')`,
    [groupId, cooperativeId, randomUUID()],
  );
  await expectAmbiguous();
  await pool.query('DELETE FROM bus_groups WHERE cooperative_id=$1 AND id<>$2', [
    cooperativeId,
    groupId,
  ]);

  runMigration();
  const { rows } = await pool.query(
    'SELECT bus_group_id FROM frequencies WHERE cooperative_id=$1 ORDER BY departure_time',
    [cooperativeId],
  );
  expect(rows).toEqual([{ bus_group_id: groupId }, { bus_group_id: groupId }]);
});

test('el catálogo geográfico incluye 24 provincias y 223 cantones agrupados', async () => {
  const { rows } = await pool.query(`
    SELECT p.code, count(c.code)::int AS cantons
    FROM place_provinces p
    LEFT JOIN place_cantons c ON c.province_code = p.code
    GROUP BY p.code ORDER BY p.code
  `);
  expect(rows.map(({ cantons }) => cantons)).toEqual([
    15, 7, 7, 6, 7, 10, 14, 8, 25, 6, 16, 13, 22, 13, 5, 4, 8, 9, 9, 3, 7, 4, 2, 3,
  ]);
  await expect(pool.query(
    "SELECT name, province_code FROM place_cantons WHERE code IN ('2302', 'borbon') ORDER BY code",
  )).resolves.toMatchObject({
    rows: [
      { name: 'La Concordia', province_code: '23' },
      { name: 'Borbón', province_code: '08' },
    ],
  });
});

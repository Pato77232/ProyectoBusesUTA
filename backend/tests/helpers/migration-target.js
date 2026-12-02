const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { assertTestDatabase } = require('../../scripts/test-database');

// Deja como última la migración cuyo down se quiere comprobar.
async function rollbackBefore(pool, target) {
  assertTestDatabase();
  const { rows } = await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC');
  const position = rows.findIndex(({ name }) => name === target);
  if (position < 0) throw new Error(`Migración de prueba no aplicada: ${target}`);
  if (position > 0) await rollbackThrough(pool, rows[position - 1].name);
  const current = await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC LIMIT 1');
  expect(current.rows[0].name).toBe(target);
}

// Un proceso conserva los down individuales, sus transacciones y las protecciones
// del migrador; evita iniciar Node una vez por cada migración histórica.
async function rollbackThrough(pool, target, databaseUrl = assertTestDatabase()) {
  assertTestDatabase({ ...process.env, DATABASE_URL: databaseUrl });
  const { rows } = await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC');
  const position = rows.findIndex(({ name }) => name === target);
  if (position < 0) throw new Error(`Migración de prueba no aplicada: ${target}`);
  const report = JSON.parse(
    execFileSync(
      process.execPath,
      [path.join(__dirname, '../../scripts/diagnose-migrations.js'), 'down', target],
      { env: { ...process.env, DATABASE_URL: databaseUrl }, encoding: 'utf8', stdio: 'pipe' },
    ),
  );
  expect(report.ok).toBe(true);
  expect(report.steps.map(({ migration, ok }) => ({ migration, ok }))).toEqual(
    rows.slice(0, position + 1).map(({ name }) => ({ migration: name, ok: true })),
  );
  expect((await pool.query('SELECT name FROM pgmigrations ORDER BY id DESC')).rows).toEqual(
    rows.slice(position + 1),
  );
}

module.exports = { rollbackBefore, rollbackThrough };

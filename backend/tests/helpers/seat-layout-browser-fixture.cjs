// Datos exclusivamente ficticios para PostgreSQL efímero dedicado.
const { assertTestDatabase } = require('../../scripts/test-database');
const { Pool } = require('pg');
const { createHasher } = require('../../src/modules/auth/infrastructure/password-hasher');
async function seed() {
  const url = assertTestDatabase();
  if (new URL(url).pathname !== '/crf51_browser_test')
    throw new Error('Usa la base QA exclusiva crf51_browser_test.');
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query('TRUNCATE cooperatives, users, auth_sessions CASCADE');
    const hash = await (await createHasher()).hash('Ficticia-plantillas-QA-2026');
    const {
      rows: [cooperative],
    } = await pool.query(
      "INSERT INTO cooperatives(name,ruc) VALUES('QA Editor','0011111111111') RETURNING id",
    );
    await pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('editor-qa@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
      [hash, cooperative.id],
    );
    await pool.query(
      "INSERT INTO bus_groups(name,category,cooperative_id) VALUES('QA rutas','LONG_ROUTE',$1)",
      [cooperative.id],
    );
  } finally {
    await pool.end();
  }
}
seed().catch(() => {
  process.stderr.write('Falló la preparación ficticia.\n');
  process.exitCode = 1;
});

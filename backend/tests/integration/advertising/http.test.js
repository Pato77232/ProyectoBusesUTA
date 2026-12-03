const http = require('node:http');
const { start } = require('../../../src/server');
const { createHasher } = require('../../../src/modules/auth/infrastructure/password-hasher');
const { runMigration, testPool } = require('../../helpers/database');
const { assertTestDatabase } = require('../../../scripts/test-database');
const publishTrips = require('../../helpers/advertising-trip');
const Browser = require('../../helpers/session-browser');
let pool, running, base, cooperativeId;
const password = 'publicidad-contrasena-ficticia-2030';
beforeAll(async () => {
  runMigration();
  pool = testPool();
  await pool.query('TRUNCATE cooperatives, users CASCADE');
  cooperativeId = (
    await pool.query(
      "INSERT INTO cooperatives(name,ruc) VALUES('Publicidad','1234567890123') RETURNING id",
    )
  ).rows[0].id;
  const hash = await (await createHasher()).hash(password);
  await pool.query(
    "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES('publicidad-admin@example.ec',$1,'COOPERATIVE_ADMIN',$2)",
    [hash, cooperativeId],
  );
  await pool.query(
    "INSERT INTO users(email,password_hash,role) VALUES('publicidad-general@example.ec',$1,'SYSTEM_ADMIN')",
    [hash],
  );
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  running = await start({
    PORT: String(port),
    DATABASE_URL: assertTestDatabase(),
    JWT_SECRET: 'publicidad-secreto-ficticio-de-prueba-123456',
    NODE_ENV: 'test',
    BOOKING_EXPIRATION_ENABLED: 'false',
  });
  base = `http://127.0.0.1:${port}`;
});
afterAll(async () => {
  if (running) await running.stop();
  if (pool) {
    await pool.query('TRUNCATE cooperatives, users CASCADE');
    await pool.end();
  }
});
test('autoriza por rol y exige CSRF antes de cambiar contratos y anuncios', async () => {
  const guest = new Browser(base);
  expect((await guest.request('/api/v1/advertising/me')).status).toBe(401);
  const general = new Browser(base);
  const cooperative = new Browser(base);
  await general.login('publicidad-general@example.ec', password);
  await cooperative.login('publicidad-admin@example.ec', password);
  const tripIds = await publishTrips({ pool, browser: cooperative, cooperativeId });
  const options = await (await cooperative.request('/api/v1/advertising/me/options')).json();
  expect(options.trips).toHaveLength(3);
  expect(options.trips[0]).toMatchObject({
    originProvince: 'Tungurahua',
    originCanton: 'Ambato',
    destinationProvince: 'Cotopaxi',
    destinationCanton: 'Latacunga',
  });
  const contract = `/api/v1/advertising/contracts/${cooperativeId}`;
  expect((await cooperative.request(contract, 'PUT', { quota: 1 })).status).toBe(403);
  expect((await general.request(contract, 'PUT', { quota: 1 }, '')).status).toBe(403);
  expect((await general.request(contract, 'PUT', { quota: 1, reference: 'Acuerdo' })).status).toBe(
    200,
  );
  expect((await general.request('/api/v1/advertising/me')).status).toBe(403);
  expect(
    (await cooperative.request('/api/v1/advertising/me/routes', 'POST', { tripId: tripIds[0] }, ''))
      .status,
  ).toBe(403);
  expect(
    (
      await cooperative.request('/api/v1/advertising/me/routes', 'POST', {
        tripId: tripIds[0],
      })
    ).status,
  ).toBe(201);
  const { routes } = await (await cooperative.request('/api/v1/advertising/me')).json();
  expect(routes).toHaveLength(1);
  const results = await (
    await guest.request('/api/v1/trips?origin=Ambato&destination=Latacunga&date=2099-01-01')
  ).json();
  expect(results.trips[0]).toMatchObject({ tripId: tripIds[0], sponsored: true });
  expect(
    (
      await cooperative.request('/api/v1/advertising/me/routes', 'POST', {
        origin: 'Ambato',
        destination: 'Latacunga',
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await cooperative.request('/api/v1/advertising/me/routes', 'POST', {
        tripId: require('node:crypto').randomUUID(),
      })
    ).status,
  ).toBe(409);
});

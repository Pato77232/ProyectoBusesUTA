const { randomUUID } = require('node:crypto');
const { runMigration, testPool } = require('../../helpers/database');
const Repository = require('../../../src/modules/advertising/infrastructure/pg-advertising-repository');
const serviceFor = require('../../../src/modules/advertising/application/advertising');
let pool, repository, service, coop, other, admin, actor;
const firstTrip = randomUUID(),
  secondTrip = randomUUID();
beforeAll(async () => {
  runMigration();
  pool = testPool();
  repository = new Repository(pool);
  service = serviceFor(repository, {
    list: async (cooperativeId, tripId) =>
      cooperativeId === coop
        ? [
            {
              tripId,
              origin: 'Ambato',
              destination: tripId === firstTrip ? 'Quito' : 'Latacunga',
              originCode: '1801',
              destinationCode: tripId === firstTrip ? '1701' : '0501',
            },
          ]
        : [],
  });
  const suffix = String(
    BigInt('0x' + randomUUID().replaceAll('-', '').slice(0, 10)) % 10000000000n,
  ).padStart(10, '0');
  coop = (
    await pool.query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING id', [
      'Publicidad A',
      '3' + suffix + '01',
    ])
  ).rows[0].id;
  other = (
    await pool.query('INSERT INTO cooperatives(name,ruc) VALUES($1,$2) RETURNING id', [
      'Publicidad B',
      '4' + suffix + '02',
    ])
  ).rows[0].id;
  admin = (
    await pool.query(
      "INSERT INTO users(email,password_hash,role) VALUES($1,'hash','SYSTEM_ADMIN') RETURNING id,role",
      [`ad-${suffix}@example.test`],
    )
  ).rows[0];
  actor = (
    await pool.query(
      "INSERT INTO users(email,password_hash,role,cooperative_id) VALUES($1,'hash','COOPERATIVE_ADMIN',$2) RETURNING id,role,cooperative_id",
      [`coop-${suffix}@example.test`, coop],
    )
  ).rows[0];
});
afterAll(async () => {
  if (pool) {
    await pool.query('DELETE FROM advertising_routes WHERE cooperative_id=ANY($1::uuid[])', [
      [coop, other],
    ]);
    await pool.query('DELETE FROM advertising_contracts WHERE cooperative_id=ANY($1::uuid[])', [
      [coop, other],
    ]);
    await pool.query('DELETE FROM users WHERE id=ANY($1::uuid[])', [
      [admin?.id, actor?.id].filter(Boolean),
    ]);
    await pool.query('DELETE FROM seat_types WHERE cooperative_id=ANY($1::uuid[])', [
      [coop, other].filter(Boolean),
    ]);
    await pool.query('DELETE FROM cooperatives WHERE id=ANY($1::uuid[])', [
      [coop, other].filter(Boolean),
    ]);
    await pool.end();
  }
});
test('cupo serializado, aislamiento, reducción, reutilización y vencimiento', async () => {
  await expect(
    service.setContract(coop, { quota: 1, reference: 'Acuerdo A' }, actor),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await service.setContract(coop, { quota: 1, reference: 'Acuerdo A' }, admin);
  const attempts = await Promise.allSettled([
    service.activate({ tripId: firstTrip }, actor),
    service.activate({ tripId: secondTrip }, actor),
  ]);
  expect(attempts.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  expect(attempts.find((x) => x.status === 'rejected').reason.code).toBe('ADVERTISING_QUOTA_FULL');
  let { routes } = await service.list(actor);
  expect(routes).toHaveLength(1);
  await expect(service.setContract(coop, { quota: 0 }, admin)).rejects.toMatchObject({
    code: 'ADVERTISING_QUOTA_TOO_LOW',
  });
  await expect(
    service.deactivate(routes[0].id, { ...actor, cooperative_id: other }),
  ).rejects.toMatchObject({ code: 'ADVERTISING_NOT_FOUND' });
  await service.deactivate(routes[0].id, actor);
  await service.activate({ tripId: firstTrip }, actor);
  expect(
    (
      await pool.query(
        'SELECT origin_canton_code FROM advertising_routes WHERE cooperative_id=$1 AND active',
        [coop],
      )
    ).rows[0].origin_canton_code,
  ).toBe('1801');
  await pool.query(
    "UPDATE advertising_routes SET month=(date_trunc('month', clock_timestamp() AT TIME ZONE 'America/Guayaquil') - interval '1 month')::date WHERE cooperative_id=$1 AND active",
    [coop],
  );

  expect((await service.list(actor)).routes).toHaveLength(0);
  await service.activate({ tripId: firstTrip }, actor);
  ({ routes } = await service.list(actor));
  expect(routes).toHaveLength(1);
});

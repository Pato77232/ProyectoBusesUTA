const { randomUUID } = require('node:crypto');
const { testPool } = require('../../helpers/database');
const createPublicTripSearch = require('../../../src/modules/route-sheets/infrastructure/create-public-trip-search');
let pool, client;
beforeAll(async () => {
  pool = testPool();
  client = await pool.connect();
  await client.query('CREATE TEMP TABLE route_sheets(id uuid, cooperative_id uuid, status text)');
  await client.query(
    'CREATE TEMP TABLE route_sheet_trips(id uuid, route_sheet_id uuid, cooperative_id uuid, route_points jsonb)',
  );
});
afterAll(async () => {
  client.release();
  await pool.end();
});
test('prioriza patrocinio antes del límite y revalida venta', async () => {
  const sponsor = randomUUID();
  const regular = randomUUID();
  const sheet = randomUUID();
  const sponsoredSheet = randomUUID();
  await client.query("INSERT INTO route_sheets VALUES ($1,$2,'PUBLISHED'),($3,$4,'PUBLISHED')", [
    sheet,
    regular,
    sponsoredSheet,
    sponsor,
  ]);
  const points = JSON.stringify([
    { locationKey: 'Ambato', departureAt: '2099-01-01T12:00:00Z' },
    { locationKey: 'Quito', arrivalAt: '2099-01-01T14:00:00Z' },
  ]);
  for (let i = 0; i < 101; i += 1)
    await client.query('INSERT INTO route_sheet_trips VALUES($1,$2,$3,$4)', [
      randomUUID(),
      sheet,
      regular,
      points,
    ]);
  const target = randomUUID();
  const late = JSON.stringify([
    { locationKey: 'Ambato', departureAt: '2099-01-01T23:00:00Z' },
    { locationKey: 'Quito', arrivalAt: '2099-01-02T01:00:00Z' },
  ]);
  await client.query('INSERT INTO route_sheet_trips VALUES($1,$2,$3,$4)', [
    target,
    sponsoredSheet,
    sponsor,
    late,
  ]);
  const calls = [];
  const tripQueries = {
    findBookableForSegment: async (segment) => {
      calls.push(segment.tripId);
      if (segment.tripId === target)
        return {
          tripId: target,
          cooperativeId: sponsor,
          fromPosition: 0,
          toPosition: 1,
          boardingAt: '2099-01-01T23:00:00Z',
          routePoints: JSON.parse(late),
          currency: 'USD',
          amountCents: 100,
        };
      return null;
    },
  };
  const search = createPublicTripSearch({
    pool: client,
    tripQueries,
    sponsoredTripIds: async () => [target],
  });
  const result = await search.find({ origin: 'Ambato', destination: 'Quito', date: '2099-01-01' });
  expect(calls[0]).toBe(target);
  expect(calls).toHaveLength(100);
  expect(result.truncated).toBe(true);
  expect(result.trips).toHaveLength(1);
  expect(result.trips[0]).toMatchObject({ tripId: target, sponsored: true });
});

const PgBus = require('../../src/modules/fleet/infrastructure/pg-bus.repository');
const { busRequest } = require('./fleet-bus');
const fixture = require('./route-programming');
module.exports = async ({ pool, browser, cooperativeId }) => {
  const group = (
    await pool.query(
      "INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Publicidad QA','LONG_ROUTE') RETURNING id",
      [cooperativeId],
    )
  ).rows[0].id;
  const bus = await new PgBus(pool).create(busRequest({ cooperativeId, busGroupId: group }));
  const f = fixture({ cooperativeId, busGroupId: group, busId: bus.id, date: '2099-01-01' });
  for (const frequency of f.frequencies)
    await pool.query(
      `INSERT INTO frequencies(id,cooperative_id,origin,destination,departure_time,ant_resolution_number,bus_group_id,origin_canton_code,destination_canton_code) VALUES($1,$2,$3,$4,$5,$6,$7,(SELECT code FROM place_cantons WHERE lower(name)=lower($3) LIMIT 1),(SELECT code FROM place_cantons WHERE lower(name)=lower($4) LIMIT 1))`,
      [
        frequency.id,
        cooperativeId,
        frequency.origin,
        frequency.destination,
        frequency.departureTime,
        frequency.antResolutionNumber,
        group,
      ],
    );
  async function request(path, method, body) {
    const response = await browser.request(path, method, body);
    const data = await response.json();
    if (!response.ok) throw new Error(`${path}: ${JSON.stringify(data)}`);
    return data;
  }
  const sheet = await request('/api/v1/route-sheets', 'POST', {
    busGroupId: group,
    routeDate: '2099-01-01',
  });
  const endpoint = '/api/v1/route-sheets/' + sheet.routeSheet.id;
  await request(endpoint + '/programming', 'PUT', f.body);
  await request(endpoint + '/tariff', 'PUT', {
    expectedRevision: 0,
    policy: {
      vipSurchargeBps: 2500,
      minorDiscountBps: 5000,
      seniorDiscountBps: 5000,
      disabilityDiscountBps: 5000,
    },
    frequencies: f.frequencies.map((x) => ({
      frequencyId: x.id,
      prices: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
    })),
  });
  const published = await request(endpoint + '/publish', 'POST', {});
  return published.routeSheet.commercial.tripIds;
};

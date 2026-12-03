const searchTrips = require('../../../src/modules/search/application/search-trips');
const listUpcoming = require('../../../src/modules/search/application/list-upcoming');
const { randomUUID } = require('node:crypto');
const cooperativeId = randomUUID();
const base = {
  cooperativeId,
  fromPosition: 0,
  toPosition: 1,
  origin: 'Ambato',
  destination: 'Quito',
  currency: 'USD',
  amountCents: 100,
  stopCount: 0,
  arrivalAt: '2030-01-01T15:00:00Z',
};
const earlier = {
  ...base,
  tripId: randomUUID(),
  boardingAt: '2030-01-01T12:00:00Z',
  sponsored: false,
};
const later = {
  ...base,
  tripId: randomUUID(),
  boardingAt: '2030-01-01T14:00:00Z',
  sponsored: true,
};
const cooperativeQueries = {
  findByIds: async () => [{ id: cooperativeId, name: 'Cooperativa', status: 'ACTIVE' }],
};
test('la búsqueda muestra primero el viaje patrocinado aunque salga después', async () => {
  const search = searchTrips({
    tripSearch: { find: async () => ({ trips: [earlier, later], truncated: false }) },
    cooperativeQueries,
  });
  expect(
    (await search({ origin: 'Ambato', destination: 'Quito', date: '2030-01-01' })).trips.map(
      (t) => t.tripId,
    ),
  ).toEqual([later.tripId, earlier.tripId]);
});
test('próximas salidas marca patrocinio y mantiene orden por hora', async () => {
  const upcoming = listUpcoming({
    tripSearch: { findUpcoming: async () => ({ trips: [later, earlier], truncated: false }) },
    cooperativeQueries,
    sponsoredTripIds: async () => [earlier.tripId, later.tripId],
  });
  const { trips } = await upcoming({});
  expect(trips.map((t) => t.tripId)).toEqual([earlier.tripId, later.tripId]);
  expect(trips.every((t) => t.sponsored)).toBe(true);
});

const searchTrips = require('../../../src/modules/search/application/search-trips');
const { randomUUID } = require('node:crypto');
const id = randomUUID(),
  cooperativeId = randomUUID();
const query = { origin: 'Salcedo', destination: 'Latacunga', date: '2030-01-01' };
const trip = {
  tripId: id,
  cooperativeId,
  fromPosition: 1,
  toPosition: 2,
  boardingAt: '2030-01-01T12:30:00Z',
  arrivalAt: '2030-01-01T13:00:00Z',
  origin: 'Salcedo',
  destination: 'Latacunga',
  currency: 'USD',
  amountCents: 250,
  passengers: ['secret'],
};
test('enriquece por API pública y proyecta solo información pública', async () => {
  const tripSearch = { find: jest.fn().mockResolvedValue({ trips: [trip], truncated: false }) };
  const cooperativeQueries = {
    findByIds: jest.fn().mockResolvedValue([
      {
        id: cooperativeId,
        name: 'Cooperativa QA',
        status: 'ACTIVE',
        email: 'private@example.ec',
      },
    ]),
  };
  const result = await searchTrips({ tripSearch, cooperativeQueries })(query);
  expect(result.trips[0]).toMatchObject({
    tripId: id,
    cooperativeName: 'Cooperativa QA',
    amountCents: 250,
  });
  expect(JSON.stringify(result)).not.toContain('secret');
  expect(JSON.stringify(result)).not.toContain('private@example.ec');
  expect(cooperativeQueries.findByIds).toHaveBeenCalledWith([cooperativeId]);
});
test('oculta viajes de cooperativas inactivas y conserva los de cooperativas activas', async () => {
  const inactiveId = randomUUID();
  const tripSearch = {
    find: jest.fn().mockResolvedValue({
      trips: [trip, { ...trip, tripId: randomUUID(), cooperativeId: inactiveId }],
      truncated: false,
    }),
  };
  const cooperativeQueries = {
    findByIds: jest.fn().mockResolvedValue([
      { id: cooperativeId, name: 'Activa', status: 'ACTIVE' },
      { id: inactiveId, name: 'Inactiva', status: 'INACTIVE' },
    ]),
  };
  await expect(searchTrips({ tripSearch, cooperativeQueries })(query)).resolves.toMatchObject({
    trips: [{ cooperativeId, cooperativeName: 'Activa' }],
    truncated: false,
  });
});
test.each([
  { ...query, date: '2030-02-30' },
  { ...query, cooperativeId },
  { ...query, origin: ['Salcedo'] },
  { ...query, destination: 'salcedo' },
])('valida antes de consultar %p', async (input) => {
  const tripSearch = { find: jest.fn() };
  await expect(searchTrips({ tripSearch })(input)).rejects.toMatchObject({
    code: 'SEARCH_INVALID',
    httpStatus: 400,
  });
  expect(tripSearch.find).not.toHaveBeenCalled();
});
test('falta de fuente no es ausencia de viajes', async () => {
  const tripSearch = { find: jest.fn().mockRejectedValue(new Error('private SQL')) };
  await expect(searchTrips({ tripSearch })(query)).rejects.toMatchObject({
    code: 'SEARCH_UNAVAILABLE',
    httpStatus: 503,
    message: expect.not.stringContaining('SQL'),
  });
});

test('para cinco pasajeros solo conserva viajes con cinco asientos disponibles', async () => {
  const secondTrip = {
    ...trip,
    tripId: 'bbbbbbbb-0000-4000-8000-000000000002',
    passengers: undefined,
  };
  const countAvailableSeats = jest.fn().mockResolvedValueOnce(4).mockResolvedValueOnce(5);
  const result = await searchTrips({
    tripSearch: {
      find: jest.fn().mockResolvedValue({ trips: [trip, secondTrip], truncated: false }),
    },
    cooperativeQueries: {
      findByIds: jest
        .fn()
        .mockResolvedValue([{ id: cooperativeId, name: 'Cooperativa QA', status: 'ACTIVE' }]),
    },
    countAvailableSeats,
  })({ ...query, passengers: '5' });

  expect(result.trips.map(({ tripId }) => tripId)).toEqual([secondTrip.tripId]);
  expect(countAvailableSeats).toHaveBeenNthCalledWith(1, {
    tripId: trip.tripId,
    fromPosition: trip.fromPosition,
    toPosition: trip.toPosition,
  });
  expect(countAvailableSeats).toHaveBeenNthCalledWith(2, {
    tripId: secondTrip.tripId,
    fromPosition: secondTrip.fromPosition,
    toPosition: secondTrip.toPosition,
  });
});

test('un error al consultar disponibilidad no se presenta como búsqueda vacía', async () => {
  await expect(
    searchTrips({
      tripSearch: { find: jest.fn().mockResolvedValue({ trips: [trip], truncated: false }) },
      cooperativeQueries: { findByIds: jest.fn() },
      countAvailableSeats: jest.fn().mockRejectedValue(new Error('private booking data')),
    })({ ...query, passengers: 2 }),
  ).rejects.toMatchObject({ code: 'SEARCH_UNAVAILABLE', httpStatus: 503 });
});

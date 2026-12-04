const createGetDriverPassengerManifest = require('../../../src/modules/tickets/application/get-driver-passenger-manifest');

const tripId = '11111111-1111-4111-8111-111111111111';
const driverId = '22222222-2222-4222-8222-222222222222';
const cooperativeId = '33333333-3333-4333-8333-333333333333';
const sale = {
  bookingId: 'booking-qa',
  tripId,
  fromPosition: 0,
  toPosition: 1,
  passengers: [
    { seatId: 'seat-1', fullName: 'Pasajero QA' },
    { seatId: 'seat-2', fullName: 'Pasajera QA' },
  ],
};

function setup({ trip, sales = [sale], boardings = [] } = {}) {
  const calls = [];
  const useCase = createGetDriverPassengerManifest({
    driverTrips: {
      findForDriver: jest.fn(async (input) => {
        calls.push(['trip', input]);
        return trip === undefined ? { tripId, status: 'IN_PROGRESS' } : trip;
      }),
    },
    soldBookings: {
      findSoldPassengersForTrip: jest.fn(async (input) => {
        calls.push(['sales', input]);
        return sales;
      }),
    },
    seatMapQueries: {
      findSeatMap: jest.fn(async (input) => {
        calls.push(['map', input]);
        return [
          { seatId: 'seat-1', label: 1 },
          { seatId: 'seat-2', label: 2 },
        ];
      }),
    },
    ticketRepository: {
      findBoardingStatesForTrip: jest.fn(async () => boardings),
    },
  });
  return { calls, useCase };
}

const input = { tripId, driverId, cooperativeId };

test('entrega nombre, número de asiento y abordaje sin cédula ni correo', async () => {
  const { useCase } = setup({
    boardings: [{ bookingId: sale.bookingId, seatId: 'seat-1', boardedAt: new Date() }],
  });
  const result = await useCase(input);
  expect(result).toMatchObject({
    tripId,
    tripStatus: 'IN_PROGRESS',
    passengers: [
      { fullName: 'Pasajero QA', seatNumber: 1, boardingStatus: 'BOARDED' },
      { fullName: 'Pasajera QA', seatNumber: 2, boardingStatus: 'PENDING' },
    ],
  });
  expect(JSON.stringify(result)).not.toMatch(/seat-1|identificationNumber|email/);
});

test('al finalizar el viaje los boletos no marcados quedan como no abordó', async () => {
  const { useCase } = setup({ trip: { tripId, status: 'FINISHED' } });
  await expect(useCase(input)).resolves.toMatchObject({
    passengers: [
      { boardingStatus: 'NOT_BOARDED' },
      { boardingStatus: 'NOT_BOARDED' },
    ],
  });
});

test('un viaje sin asignación no revela ventas ni consulta asientos', async () => {
  const { calls, useCase } = setup({ trip: null });
  await expect(useCase(input)).rejects.toMatchObject({
    code: 'DRIVER_PASSENGER_MANIFEST_NOT_FOUND',
    httpStatus: 404,
  });
  expect(calls.map(([kind]) => kind)).toEqual(['trip']);
});

test('valida el contexto antes de consultar datos', async () => {
  const { calls, useCase } = setup();
  await expect(useCase({ ...input, driverId: 'otro' })).rejects.toMatchObject({
    code: 'DRIVER_PASSENGER_MANIFEST_NOT_FOUND',
    httpStatus: 404,
  });
  expect(calls).toEqual([]);
});

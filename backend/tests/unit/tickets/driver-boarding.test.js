// CRF-000030 T4: el chofer valida el QR solo en su viaje asignado y en curso.
const createValidateBoarding = require('../../../src/modules/tickets/application/validate-boarding');
const createDriverTripQueries = require('../../../src/modules/route-sheets/application/create-driver-trip-queries');

const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const driver = { id: 'd-1', role: 'DRIVER', cooperative_id: 'coop-1' };
const ticket = { id: 't-1', cooperativeId: 'coop-1', bookingId: 'b-1', seatId: 's-1', code: CODE };
const sale = {
  tripId: TRIP_ID,
  cooperativeId: 'coop-1',
  passengers: [{ seatId: 's-1', fullName: 'Ana Uno' }],
  trip: {
    departureDate: '2030-01-01',
    origin: { locationKey: 'Ambato', departureAt: '2030-01-01T08:00:00-05:00' },
    destination: { locationKey: 'Quito', arrivalAt: '2030-01-01T10:30:00-05:00' },
  },
};
const NOW = new Date('2030-01-01T12:55:00Z');

function setup({ trip = { tripId: TRIP_ID, status: 'IN_PROGRESS' }, boardedAt, driverTrips } = {}) {
  const ticketRepository = {
    findByCodeForCooperative: jest.fn(async () => ({ ...ticket, boardedAt })),
    markBoarded: jest.fn(async () => ({ boardedAt: NOW })),
    findBoardedAt: jest.fn(async () => NOW),
  };
  const queries = driverTrips ?? { findForDriver: jest.fn(async () => trip) };
  const validate = createValidateBoarding({
    ticketRepository,
    soldBookings: { findSoldForBoarding: jest.fn(async () => sale) },
    driverTrips: queries,
    clock: () => NOW,
  });
  return { validate, ticketRepository, driverTrips: queries };
}

test('el chofer marca el abordaje de un boleto de su viaje en curso', async () => {
  const { validate, ticketRepository, driverTrips } = setup();
  await expect(validate({ qr: CODE, actor: driver })).resolves.toMatchObject({
    status: 'BOARDED',
    passenger: { fullName: 'Ana Uno' },
  });
  expect(driverTrips.findForDriver).toHaveBeenCalledWith({
    tripId: TRIP_ID,
    cooperativeId: 'coop-1',
    driverId: 'd-1',
  });
  expect(ticketRepository.markBoarded).toHaveBeenCalledWith({
    ticketId: 't-1',
    boardedAt: NOW,
    boardedBy: 'd-1',
  });
});

test('un boleto de otro viaje responde como inexistente, aunque ya haya abordado', async () => {
  const { validate, ticketRepository } = setup({ trip: null, boardedAt: NOW });
  await expect(validate({ qr: CODE, actor: driver })).rejects.toMatchObject({
    code: 'BOARDING_TICKET_NOT_FOUND',
    httpStatus: 404,
  });
  expect(ticketRepository.markBoarded).not.toHaveBeenCalled();
});

test.each([
  ['SCHEDULED', 'BOARDING_TRIP_NOT_IN_PROGRESS'],
  ['FINISHED', 'BOARDING_TRIP_FINISHED'],
])('con el viaje %s el chofer no valida', async (status, code) => {
  const { validate, ticketRepository } = setup({ trip: { tripId: TRIP_ID, status } });
  await expect(validate({ qr: CODE, actor: driver })).rejects.toMatchObject({
    code,
    httpStatus: 409,
  });
  expect(ticketRepository.markBoarded).not.toHaveBeenCalled();
});

test('sin la lectura de viajes de Hojas de ruta el chofer no valida', async () => {
  const { validate, ticketRepository } = setup({ driverTrips: {} });
  await expect(validate({ qr: CODE, actor: driver })).rejects.toMatchObject({
    code: 'BOARDING_FORBIDDEN',
    httpStatus: 403,
  });
  expect(ticketRepository.findByCodeForCooperative).not.toHaveBeenCalled();
});

describe('cierre del abordaje para el personal', () => {
  const staff = (status, driverTrips) =>
    setup({ driverTrips: driverTrips ?? { findStatus: jest.fn(async () => status) } });
  const clerk = { ...driver, role: 'CLERK' };

  test.each([null, 'SCHEDULED', 'IN_PROGRESS'])(
    'con el viaje %s el oficinista sigue validando',
    async (status) => {
      const { validate, driverTrips } = staff(status);
      await expect(validate({ qr: CODE, actor: clerk })).resolves.toMatchObject({
        status: 'BOARDED',
      });
      expect(driverTrips.findStatus).toHaveBeenCalledWith({
        tripId: TRIP_ID,
        cooperativeId: 'coop-1',
      });
    },
  );

  test.each(['CLERK', 'COOPERATIVE_ADMIN'])(
    'con el viaje finalizado %s ya no valida',
    async (role) => {
      const { validate, ticketRepository } = staff('FINISHED');
      await expect(validate({ qr: CODE, actor: { ...driver, role } })).rejects.toMatchObject({
        code: 'BOARDING_TRIP_FINISHED',
        httpStatus: 409,
      });
      expect(ticketRepository.markBoarded).not.toHaveBeenCalled();
    },
  );

  test('sin la lectura de viajes el personal valida como en CRF-000069', async () => {
    const { validate } = staff(null, {});
    await expect(validate({ qr: CODE, actor: clerk })).resolves.toMatchObject({
      status: 'BOARDED',
    });
  });
});

describe('lectura pública de los viajes', () => {
  const trip = (overrides) => ({ id: TRIP_ID, driverId: 'd-1', operation: null, ...overrides });
  const queries = (found) => {
    const findTrip = jest.fn(async () => found);
    return {
      findTrip,
      queries: createDriverTripQueries({ tripOperationRepository: { findTrip } }),
    };
  };
  const input = { tripId: TRIP_ID.toUpperCase(), cooperativeId: 'coop-1', driverId: 'd-1' };

  test('informa el estado del viaje asignado al chofer', async () => {
    const { queries: q, findTrip } = queries(trip());
    await expect(q.findForDriver(input)).resolves.toEqual({ tripId: TRIP_ID, status: 'SCHEDULED' });
    expect(findTrip).toHaveBeenCalledWith({ tripId: TRIP_ID, cooperativeId: 'coop-1' });
    await expect(
      queries(trip({ operation: { startedAt: 'x', finishedAt: null } })).queries.findForDriver(
        input,
      ),
    ).resolves.toMatchObject({ status: 'IN_PROGRESS' });
  });

  test('otro chofer o un viaje ajeno no obtienen nada', async () => {
    await expect(
      queries(trip({ driverId: 'otro' })).queries.findForDriver(input),
    ).resolves.toBeNull();
    await expect(queries(null).queries.findForDriver(input)).resolves.toBeNull();
  });

  test('el estado del viaje sirve al personal y un identificador no publicado devuelve null', async () => {
    const finished = trip({ operation: { startedAt: 'x', finishedAt: 'y' } });
    await expect(queries(finished).queries.findStatus(input)).resolves.toBe('FINISHED');
    const { queries: q, findTrip } = queries(finished);
    await expect(q.findStatus({ tripId: 'trip-ticket', cooperativeId: 'c' })).resolves.toBeNull();
    expect(findTrip).not.toHaveBeenCalled();
  });
});

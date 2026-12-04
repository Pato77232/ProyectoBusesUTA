// CRF-000030 T7: reporte del viaje finalizado, solo para el chofer asignado.
const createGetDriverTripReport = require('../../../src/modules/tickets/application/get-driver-trip-report');

const TRIP = '11111111-1111-4111-8111-111111111111';
const DRIVER = '22222222-2222-4222-8222-222222222222';
const COOP = '33333333-3333-4333-8333-333333333333';
const input = { tripId: TRIP, driverId: DRIVER, cooperativeId: COOP };
const detail = (status = 'FINISHED') => ({
  tripId: TRIP,
  status,
  origin: 'Ambato',
  destination: 'Quito',
  departureAt: 'a',
  arrivalAt: 'b',
  plate: 'TBM-0021',
  driverEmail: 'chofer@example.ec',
  startedAt: 'c',
  finishedAt: 'd',
});

function setup({ trip = detail(), passengers, sales } = {}) {
  const manifest = jest.fn(async () => ({
    tripId: TRIP,
    tripStatus: 'FINISHED',
    passengers: passengers ?? [
      { fullName: 'Ana', seatNumber: 1, boardingStatus: 'BOARDED' },
      { fullName: 'Pasajero a bordo', seatNumber: 2, boardingStatus: 'BOARDED' },
      { fullName: 'Luis', seatNumber: 3, boardingStatus: 'NOT_BOARDED' },
    ],
  }));
  const report = createGetDriverTripReport({
    driverTrips: { findDetailForDriver: jest.fn(async () => trip) },
    soldBookings: {
      findSoldPassengersForTrip: jest.fn(
        async () =>
          sales ?? [
            {
              passengers: [
                { seatId: 'a', fullName: 'Ana' },
                { seatId: 'c', fullName: 'Luis' },
              ],
            },
            { passengers: [{ seatId: 'b', kind: 'ONBOARD', totalPriceCents: 563 }] },
          ],
      ),
    },
    getDriverPassengerManifest: manifest,
  });
  return { report, manifest };
}

test('resume vendidos, abordaron, no abordaron y el efectivo de la venta a bordo', async () => {
  const result = await setup().report(input);
  expect(result.totals).toEqual({
    sold: 3,
    boarded: 2,
    notBoarded: 1,
    onboardSales: 1,
    onboardCashCents: 563,
  });
  expect(result.trip).toMatchObject({ plate: 'TBM-0021', startedAt: 'c', finishedAt: 'd' });
  expect(result.trip).not.toHaveProperty('status');
  expect(JSON.stringify(result)).not.toMatch(/seatId|identificationNumber/);
});

test.each(['SCHEDULED', 'IN_PROGRESS'])('con el viaje %s no se genera', async (status) => {
  const { report, manifest } = setup({ trip: detail(status) });
  await expect(report(input)).rejects.toMatchObject({
    code: 'DRIVER_TRIP_REPORT_NOT_FINISHED',
    httpStatus: 409,
  });
  expect(manifest).not.toHaveBeenCalled();
});

test('un viaje ajeno responde como inexistente', async () => {
  await expect(setup({ trip: null }).report(input)).rejects.toMatchObject({
    code: 'DRIVER_PASSENGER_MANIFEST_NOT_FOUND',
    httpStatus: 404,
  });
});

test('una venta a bordo sin importe hace fallar el reporte completo', async () => {
  const { report } = setup({ sales: [{ passengers: [{ seatId: 'b', kind: 'ONBOARD' }] }] });
  await expect(report(input)).rejects.toMatchObject({ httpStatus: 500 });
});

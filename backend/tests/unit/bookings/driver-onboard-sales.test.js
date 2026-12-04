// CRF-000030 T5: venta a bordo solo del chofer asignado y con el viaje en curso.
const createDriverOnboardSales = require('../../../src/modules/bookings/application/driver-onboard-sales');
const createViewDriverOnboardTickets = require('../../../src/modules/tickets/application/view-driver-onboard-tickets');

const TRIP = '11111111-1111-4111-8111-111111111111';
const DRIVER = '22222222-2222-4222-8222-222222222222';
const COOP = '33333333-3333-4333-8333-333333333333';
const RECEIPT = '44444444-4444-4444-8444-444444444444';
const context = (role = 'DRIVER') => ({
  sid: 'sesion',
  user: { id: DRIVER, role, cooperative_id: COOP },
});
const segment = { tripId: TRIP, fromPosition: 0, toPosition: 1 };

function setup({ status = 'IN_PROGRESS', booking } = {}) {
  const deps = {
    driverTrips: {
      findForDriver: jest.fn(async () => (status ? { tripId: TRIP, status } : null)),
    },
    cashSales: { confirmCash: jest.fn(async () => ({ status: 'SOLD' })) },
    onboardTrips: {
      findTrip: jest.fn(async () => ({
        tripId: TRIP,
        cooperativeId: COOP,
        routePoints: [{ position: 0, locationKey: 'Ambato', departureAt: 'x', extra: 'no' }],
        segments: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
      })),
    },
    getSeatAvailability: jest.fn(async () => []),
    getSeatMap: jest.fn(async () => []),
    dependencies: {
      repository: { findByOwner: jest.fn(async () => booking ?? null) },
    },
  };
  return { deps, sales: createDriverOnboardSales(deps) };
}

test('otro rol no entra a la venta a bordo', async () => {
  const { sales, deps } = setup();
  await expect(sales.route(TRIP, context('CLERK'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(deps.driverTrips.findForDriver).not.toHaveBeenCalled();
});

test.each([null, 'SCHEDULED', 'FINISHED'])(
  'con el viaje %s no se lee la ruta ni los asientos',
  async (status) => {
    const { sales, deps } = setup({ status });
    for (const read of [
      () => sales.route(TRIP, context()),
      () => sales.seatMap(segment, context()),
      () => sales.availability(segment, context()),
    ])
      await expect(read()).rejects.toMatchObject({ code: 'BOOKING_TRIP_UNAVAILABLE' });
    expect(deps.onboardTrips.findTrip).not.toHaveBeenCalled();
    expect(deps.getSeatMap).not.toHaveBeenCalled();
  },
);

test('la ruta del viaje en curso se lee con la cooperativa y el chofer de la sesión', async () => {
  const { sales, deps } = setup();
  const route = await sales.route(TRIP, context());
  expect(deps.driverTrips.findForDriver).toHaveBeenCalledWith({
    tripId: TRIP,
    cooperativeId: COOP,
    driverId: DRIVER,
  });
  expect(route).toEqual({
    tripId: TRIP,
    routePoints: [{ position: 0, locationKey: 'Ambato', arrivalAt: undefined, departureAt: 'x' }],
    segments: [{ fromPosition: 0, toPosition: 1, amountCents: 450 }],
  });
});

test('una cotización con datos personales se rechaza', async () => {
  const { sales } = setup();
  await expect(
    sales.summary({ ...segment, seatId: 's-1', fullName: 'Inventado' }, context()),
  ).rejects.toMatchObject({ code: 'BOOKING_VALIDATION_ERROR' });
});

test('el chofer no cobra una venta de boletería que comparte propietario', async () => {
  const { sales, deps } = setup({ booking: { summary: { tripId: TRIP, schemaVersion: 2 } } });
  await expect(
    sales.confirmCash('venta', { cashReceiptId: RECEIPT, amountCents: 450 }, context()),
  ).rejects.toMatchObject({ code: 'BOOKING_CASH_NOT_FOUND' });
  expect(deps.cashSales.confirmCash).not.toHaveBeenCalled();
});

test('cobra la venta a bordo con el chofer como vendedor', async () => {
  const { sales, deps } = setup({
    booking: { summary: { tripId: TRIP, passengerSchemaVersion: 1 } },
  });
  await sales.confirmCash('venta', { cashReceiptId: RECEIPT, amountCents: 450 }, context());
  expect(deps.cashSales.confirmCash).toHaveBeenCalledWith({
    bookingId: 'venta',
    cooperativeId: COOP,
    ownerId: `counter:${COOP}`,
    actorId: DRIVER,
    cashReceiptId: RECEIPT,
    amountCents: 450,
  });
});

describe('boletos de la venta a bordo', () => {
  const view = (passengers, status = 'IN_PROGRESS') => {
    const viewOwnerTickets = jest.fn(async () => ({ tickets: [] }));
    return {
      viewOwnerTickets,
      run: createViewDriverOnboardTickets({
        soldBookings: {
          findSoldForOwner: async () => ({ tripId: TRIP, cooperativeId: COOP, passengers }),
        },
        driverTrips: { findForDriver: async () => ({ tripId: TRIP, status }) },
        viewOwnerTickets,
      }),
    };
  };
  const input = { bookingId: 'venta', driverId: DRIVER, cooperativeId: COOP };

  test('una venta de boletería con datos personales no se abre como chofer', async () => {
    const { run, viewOwnerTickets } = view([{ seatId: 's', fullName: 'Ana', kind: undefined }]);
    await expect(run(input)).rejects.toMatchObject({ code: 'TICKET_NOT_FOUND' });
    expect(viewOwnerTickets).not.toHaveBeenCalled();
  });

  test('la venta a bordo se abre solo con el viaje en curso', async () => {
    await expect(view([{ seatId: 's', kind: 'ONBOARD' }]).run(input)).resolves.toEqual({
      tickets: [],
    });
    await expect(
      view([{ seatId: 's', kind: 'ONBOARD' }], 'FINISHED').run(input),
    ).rejects.toMatchObject({ code: 'TICKET_NOT_FOUND' });
  });
});

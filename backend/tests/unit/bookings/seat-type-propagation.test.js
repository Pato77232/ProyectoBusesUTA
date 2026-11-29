const { randomUUID } = require('node:crypto');
const snapshot = require('../../helpers/commercial-trip-snapshot');
const createTripQueries = require('../../../src/modules/route-sheets/application/create-trip-queries');
const catalogFactory = require('../../../src/modules/bookings/infrastructure/route-sheet-purchase-catalog');
const availabilityFactory = require('../../../src/modules/bookings/infrastructure/route-sheet-availability-catalog');
const quote = require('../../../src/modules/bookings/domain/commercial-passenger-quote');
const getAvailability = require('../../../src/modules/bookings/application/get-seat-availability.use-case');
function fixture(category = 'VIP') {
  const source = snapshot();
  source.inventory.snapshot.seatTypesVersion = 1;
  const type = { id: randomUUID(), name: 'Ejecutivo', color: '#123456', pricingCategory: category };
  for (const seat of source.inventory.snapshot.seats) {
    seat.category = category;
    seat.seatType = { ...type };
  }
  const provider = createTripQueries({
    tripRepository: { withSnapshot: async (id, work) => work(source) },
    frequencyQueryPort: {
      findById: async () => ({
        id: source.trip.frequencyId,
        cooperativeId: source.trip.cooperativeId,
        status: 'ACTIVE',
      }),
    },
    busQueryPort: {
      findById: async () => ({
        id: source.trip.busId,
        cooperativeId: source.trip.cooperativeId,
        busGroupId: source.sheet.busGroupId,
      }),
    },
    now: () => '2030-01-01T06:00:00Z',
  });
  return {
    source,
    type,
    provider,
    request: { tripId: source.trip.id, fromPosition: 0, toPosition: 2 },
  };
}
test.each(['NORMAL', 'VIP'])(
  'descriptor llega congelado a compra y conserva precio %s',
  async (category) => {
    const { provider, request, type } = fixture(category);
    const found = await catalogFactory({ tripQueries: provider }).findPurchaseContext(request);
    expect(found.seatTypesVersion).toBe(1);
    expect(found.seats[0].seatType).toEqual(type);
    const input = {
      amountCents: found.amountCents,
      policy: found.policy,
      category,
      birthDate: '1990-01-01',
      departureDate: '2030-01-01',
      disabilityVerified: false,
    };
    expect(quote(input).totalPriceCents).toBe(category === 'VIP' ? 563 : 450);
    expect(quote({ ...input, birthDate: '2020-01-01' }).totalPriceCents).toBe(
      category === 'VIP' ? 281 : 225,
    );
    expect(Object.isFrozen(found.seats[0].seatType)).toBe(true);
  },
);
test('disponibilidad transporta tipo sin confundir estado vendido', async () => {
  const { provider, request, type, source } = fixture();
  const seatId = source.inventory.snapshot.seats[0].seatId;
  const useCase = getAvailability({
    segmentCatalog: availabilityFactory({ tripQueries: provider }),
    allocationReader: {
      listEffectiveByTrip: async () => [
        { ...request, cooperativeId: source.trip.cooperativeId, seatId, status: 'SOLD' },
      ],
    },
  });
  expect((await useCase(request))[0]).toMatchObject({ seatId, status: 'SOLD', seatType: type });
});
test('versión anunciada con descriptor incompleto falla cerrado', async () => {
  const { provider, source, request } = fixture();
  delete source.inventory.snapshot.seats[0].seatType;
  await expect(provider.findPurchaseContext(request)).rejects.toMatchObject({
    code: 'COMMERCIAL_TRIP_SOURCE_UNAVAILABLE',
  });
});

test('el boleto público conserva descriptor congelado sin exportar datos privados', () => {
  const row = require('../../helpers/sold-booking-ticket')();
  const { soldBookingTicket } = require('../../../src/modules/bookings/domain/sold-booking-ticket');
  const type = { id: randomUUID(), name: 'Ejecutivo', color: '#123456', pricingCategory: 'VIP' };
  row.summary.seatTypesVersion = 1;
  for (const passenger of row.summary.passengers) {
    passenger.seatType = { ...type };
    passenger.seatCategory = 'VIP';
  }
  const value = soldBookingTicket(row, {
    bookingId: row.bookingId,
    cooperativeId: row.cooperativeId,
  });
  expect(value.passengers[0].seatType).toEqual(type);
  row.summary.passengers[0].seatType.name = 'Cambio posterior';
  expect(value.passengers[0].seatType.name).toBe('Ejecutivo');
  expect(value.passengers[0].accreditation).toBeUndefined();
});

test('disponibilidad de inventario anterior muestra tipo legado sin consultar catálogo actual', async () => {
  const { provider, request, source } = fixture('NORMAL');
  delete source.inventory.snapshot.seatTypesVersion;
  for (const seat of source.inventory.snapshot.seats) delete seat.seatType;
  const found = await availabilityFactory({ tripQueries: provider }).findBookableForSegment(
    request,
  );
  expect(found.seats[0].seatType).toEqual({
    id: null,
    name: 'Normal',
    color: '#2563EB',
    pricingCategory: 'NORMAL',
  });
  expect((await provider.findBookableForSegment(request)).seats).toBeUndefined();
});

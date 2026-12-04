// CRF-000030 T5: la venta a bordo no se cierra por la hora programada de salida.
const factory = require('../../../../src/modules/route-sheets/application/create-trip-queries');
const fixture = require('../../../helpers/commercial-trip-snapshot');

let snapshot, clock, queries;
beforeEach(() => {
  snapshot = fixture();
  clock = '2030-01-01T12:00:00.000Z';
  queries = factory({
    tripRepository: { withSnapshot: async (_id, run) => run(snapshot) },
    frequencyQueryPort: {
      findById: async () => ({
        id: snapshot.trip.frequencyId,
        cooperativeId: snapshot.trip.cooperativeId,
        status: 'ACTIVE',
      }),
    },
    busQueryPort: {
      findById: async () => ({
        id: snapshot.trip.busId,
        cooperativeId: snapshot.trip.cooperativeId,
        busGroupId: snapshot.sheet.busGroupId,
      }),
    },
    now: () => clock,
  });
});
const segment = () => ({ tripId: snapshot.trip.id, fromPosition: 0, toPosition: 2 });

test('después de la salida la compra pública se cierra y la venta a bordo sigue', async () => {
  clock = snapshot.trip.departureAt;
  expect(await queries.findPurchaseContext(segment())).toBeNull();
  await expect(queries.onboard.findPurchaseContext(segment())).resolves.toMatchObject({
    amountCents: 450,
    fromPosition: 0,
  });
  await expect(queries.onboard.findBookableForSegment(segment())).resolves.not.toBeNull();
});

test('la ruta a bordo entrega todas las paradas y los tramos con precio', async () => {
  clock = '2030-01-02T05:20:00.000Z';
  expect(await queries.findBookableById(snapshot.trip.id)).toBeNull();
  const trip = await queries.onboard.findTrip(snapshot.trip.id);
  expect(trip.routePoints.map(({ position }) => position)).toEqual([0, 1, 2]);
  expect(trip.segments).toContainEqual({ fromPosition: 0, toPosition: 2, amountCents: 450 });
  expect(trip.segments).toContainEqual({ fromPosition: 1, toPosition: 2, amountCents: 300 });
});

test('la venta a bordo conserva las demás reglas: hoja publicada y tramo dentro del recorrido', async () => {
  clock = snapshot.trip.departureAt;
  await expect(
    queries.onboard.findPurchaseContext({ ...segment(), toPosition: 9 }),
  ).rejects.toMatchObject({ code: 'COMMERCIAL_TRIP_INVALID' });
  snapshot.sheet.status = 'DRAFT';
  expect(await queries.onboard.findTrip(snapshot.trip.id)).toBeNull();
});

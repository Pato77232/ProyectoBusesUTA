const {
  createBusReplacementRequest,
} = require('../../domain/value-objects/bus-replacement-request');
const { commercialInventory } = require('../../domain/value-objects/commercial-inventory');
const { planBusReplacement } = require('../../domain/services/plan-bus-replacement');
const { RouteSheetNotFoundError } = require('../../domain/errors/route-sheet-errors');
const { CommercialTripSourceError } = require('../../domain/errors/commercial-trip-errors');
const {
  BusReplacementBusNotFoundError,
  BusReplacementConflictError,
} = require('../../domain/errors/bus-replacement-errors');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function assertBusExists(busQueryPort, busId, cooperativeId) {
  const bus = await busQueryPort.findById(busId, cooperativeId);
  if (!bus) throw new BusReplacementBusNotFoundError();
}

// CRF-000049: sustituye el bus averiado en las salidas futuras de una hoja publicada.
function replaceRouteSheetBusUseCase({
  replacementRepository,
  busQueryPort,
  seatQueryPort,
  now = () => new Date().toISOString(),
}) {
  return async ({ routeSheetId, cooperativeId, modifiedBy, body }) => {
    if (
      !replacementRepository?.withLockedSheet ||
      !busQueryPort?.findById ||
      !seatQueryPort?.listByBus
    )
      throw new CommercialTripSourceError();
    if (typeof routeSheetId !== 'string' || !UUID.test(routeSheetId))
      throw new RouteSheetNotFoundError();
    const request = createBusReplacementRequest(body, Date.parse(now()));
    await assertBusExists(busQueryPort, request.fromBusId, cooperativeId);
    await assertBusExists(busQueryPort, request.toBusId, cooperativeId);
    const context = { routeSheetId: routeSheetId.toLowerCase(), cooperativeId, modifiedBy };
    return replacementRepository.withLockedSheet(context, async (session) => {
      if (!session.sheet) throw new RouteSheetNotFoundError();
      if (session.sheet.status !== 'PUBLISHED')
        throw new BusReplacementConflictError(
          'ROUTE_SHEET_NOT_PUBLISHED',
          'Solo se reemplaza el bus de una hoja publicada.',
        );
      const trips = await session.listEffectiveTrips();
      const candidates = trips.filter((trip) => trip.busId === request.fromBusId);
      const occupiedByTrip = await session.lockOccupiedSeatIds(candidates.map((trip) => trip.id));
      const targetInventory = commercialInventory(
        await seatQueryPort.listByBus({ busId: request.toBusId, cooperativeId }),
        request.toBusId,
      );
      const planned = planBusReplacement({
        request,
        trips,
        occupiedByTrip,
        targetInventory,
        commitments: await session.listBusCommitments(request.toBusId),
      });
      const saved = await session.save({ request, planned });
      return Object.freeze({
        replacementId: saved.id,
        routeSheetId: context.routeSheetId,
        fromBusId: request.fromBusId,
        toBusId: request.toBusId,
        effectiveFrom: new Date(request.effectiveFromMs).toISOString(),
        reason: request.reason,
        affectedTrips: planned.map(({ tripId, departureAt }) => ({ tripId, departureAt })),
      });
    });
  };
}

module.exports = replaceRouteSheetBusUseCase;

const getBookingSummary = require('./get-booking-summary.use-case');
const createBooking = require('./create-booking.use-case');
const { BookingValidationError } = require('../domain/booking-error');
const BookingAccessError = require('../domain/booking-access-error');
const BookingTripUnavailableError = require('../domain/booking-trip-unavailable-error');
const BookingCashError = require('../domain/booking-cash-error');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECEIPT = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function driver(context) {
  const user = context?.user;
  if (
    typeof context?.sid !== 'string' ||
    !context.sid.trim() ||
    user?.role !== 'DRIVER' ||
    !UUID.test(user.id ?? '') ||
    !UUID.test(user.cooperative_id ?? '')
  )
    throw new BookingAccessError('FORBIDDEN');
  return Object.freeze({
    actorId: user.id.toLowerCase(),
    cooperativeId: user.cooperative_id.toLowerCase(),
    ownerId: `counter:${user.cooperative_id.toLowerCase()}`,
    driverId: user.id.toLowerCase(),
  });
}

function purchase(input) {
  const fields = ['tripId', 'fromPosition', 'toPosition', 'seatId'];
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== fields.length ||
    Object.keys(input).some((key) => !fields.includes(key)) ||
    typeof input.seatId !== 'string' ||
    !input.seatId.trim()
  )
    throw new BookingValidationError();
  return Object.freeze({
    tripId: input.tripId,
    fromPosition: input.fromPosition,
    toPosition: input.toPosition,
    seatIds: Object.freeze([input.seatId.trim()]),
    passengers: Object.freeze([Object.freeze({ seatId: input.seatId.trim(), kind: 'ONBOARD' })]),
  });
}

function routeView(trip) {
  if (!trip || !Array.isArray(trip.routePoints) || !Array.isArray(trip.segments))
    throw new BookingTripUnavailableError();
  return Object.freeze({
    tripId: trip.tripId,
    routePoints: Object.freeze(
      trip.routePoints.map(({ position, locationKey, arrivalAt, departureAt }) =>
        Object.freeze({ position, locationKey, arrivalAt, departureAt }),
      ),
    ),
    segments: trip.segments,
  });
}

/** CRF-000030 T5: venta a bordo del chofer en su viaje en curso (pasajero ONBOARD, efectivo). */
function createDriverOnboardSales({
  dependencies,
  driverTrips,
  cashSales,
  onboardTrips,
  getSeatAvailability,
  getSeatMap,
}) {
  if (
    typeof driverTrips?.findForDriver !== 'function' ||
    typeof cashSales?.confirmCash !== 'function' ||
    typeof onboardTrips?.findTrip !== 'function' ||
    typeof getSeatAvailability !== 'function' ||
    typeof getSeatMap !== 'function'
  )
    throw new TypeError('Faltan dependencias para la venta a bordo.');

  async function assertAssignedInProgress(target, actor) {
    let trip;
    try {
      trip = await driverTrips.findForDriver({
        tripId: target.tripId,
        cooperativeId: actor.cooperativeId,
        driverId: actor.driverId,
      });
    } catch {
      throw new BookingTripUnavailableError();
    }
    // findForDriver ya filtra por la cooperativa y el chofer de la sesión.
    if (!trip || trip.status !== 'IN_PROGRESS') throw new BookingTripUnavailableError();
  }

  const useCaseDependencies = {
    ...dependencies,
    allowOnboard: true,
    buyerIdentity: { resolve: async (context) => ({ ownerId: driver(context).ownerId }) },
    passengerVerifier: {
      verify: async ({ passengers }) =>
        passengers.map(({ seatId }) => ({
          seatId,
          birthDateVerified: false,
          disabilityVerified: false,
        })),
    },
  };

  async function forSegment(read, segment, context) {
    const actor = driver(context);
    await assertAssignedInProgress(segment, actor);
    return read(segment);
  }

  return Object.freeze({
    async route(tripId, context) {
      const actor = driver(context);
      await assertAssignedInProgress({ tripId }, actor);
      let trip;
      try {
        trip = await onboardTrips.findTrip(tripId);
      } catch {
        throw new BookingTripUnavailableError();
      }
      return routeView(trip);
    },
    availability: (segment, context) => forSegment(getSeatAvailability, segment, context),
    seatMap: (segment, context) => forSegment(getSeatMap, segment, context),
    async summary(input, context) {
      const actor = driver(context);
      const request = purchase(input);
      await assertAssignedInProgress(request, actor);
      const result = await getBookingSummary(useCaseDependencies)(request, context);
      if (result.summary.cooperativeId !== actor.cooperativeId)
        throw new BookingTripUnavailableError();
      return result;
    },
    async create(input, requestKey, context) {
      const actor = driver(context);
      if (typeof requestKey !== 'string' || !RECEIPT.test(requestKey))
        throw new BookingValidationError();
      const allowed = [
        'tripId',
        'fromPosition',
        'toPosition',
        'seatId',
        'summaryAccepted',
        'acceptedSummaryRevision',
      ];
      if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).length !== allowed.length ||
        Object.keys(input).some((key) => !allowed.includes(key))
      )
        throw new BookingValidationError();
      const request = purchase(
        Object.fromEntries(
          ['tripId', 'fromPosition', 'toPosition', 'seatId'].map((key) => [key, input[key]]),
        ),
      );
      await assertAssignedInProgress(request, actor);
      const accepted = {
        ...request,
        summaryAccepted: input?.summaryAccepted,
        acceptedSummaryRevision: input?.acceptedSummaryRevision,
        requestKey,
      };
      const result = await createBooking(useCaseDependencies)(accepted, context);
      if (result.summary.cooperativeId !== actor.cooperativeId)
        throw new BookingTripUnavailableError();
      return result;
    },
    async confirmCash(bookingId, body, context) {
      const actor = driver(context);
      if (
        typeof bookingId !== 'string' ||
        !bookingId.trim() ||
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length !== 2 ||
        !RECEIPT.test(body.cashReceiptId ?? '') ||
        !Number.isSafeInteger(body.amountCents) ||
        body.amountCents <= 0
      )
        throw new BookingValidationError();
      const booking = await dependencies.repository.findByOwner({
        bookingId,
        ownerId: actor.ownerId,
        cooperativeId: actor.cooperativeId,
      });
      // El chofer solo cobra ventas a bordo; las de boletería comparten propietario `counter:`.
      if (!booking || booking.summary?.passengerSchemaVersion !== 1)
        throw new BookingCashError('BOOKING_CASH_NOT_FOUND');
      await assertAssignedInProgress({ tripId: booking.summary.tripId }, actor);
      try {
        return await cashSales.confirmCash({
          bookingId,
          cooperativeId: actor.cooperativeId,
          ownerId: actor.ownerId,
          actorId: actor.actorId,
          cashReceiptId: body.cashReceiptId,
          amountCents: body.amountCents,
        });
      } catch (error) {
        if (error instanceof BookingCashError) throw error;
        throw new BookingCashError('BOOKING_CASH_UNCERTAIN');
      }
    },
  });
}

module.exports = createDriverOnboardSales;

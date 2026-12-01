const {
  createAvailabilityRequest,
  createAvailabilityTrip,
} = require('../domain/availability-request');
const { BookingValidationError } = require('../domain/booking-error');
const BookingTripUnavailableError = require('../domain/booking-trip-unavailable-error');
const { listSeatAvailability } = require('../domain/seat-availability');

function getSeatAvailability({ tripCatalog, segmentCatalog, allocationReader }) {
  return async (input) => {
    const request = createAvailabilityRequest(input);
    const foundTrip = segmentCatalog
      ? await segmentCatalog.findBookableForSegment(request)
      : await tripCatalog.findBookableById(request.tripId);
    if (foundTrip === null) throw new BookingTripUnavailableError();
    const trip = createAvailabilityTrip(foundTrip, request.tripId);
    if (request.toPosition >= trip.routePointCount) throw new BookingValidationError();

    const context = Object.freeze({ tripId: trip.tripId, cooperativeId: trip.cooperativeId });
    const allocations = await allocationReader.listEffectiveByTrip(context);
    const availability = listSeatAvailability({
      query: { ...request, cooperativeId: trip.cooperativeId },
      seatIds: trip.seatIds,
      allocations,
    });
    if (!Array.isArray(foundTrip.seats)) return availability;
    return Object.freeze(
      availability.map((seat) => {
        const source = foundTrip.seats.find((entry) => entry.seatId === seat.seatId);
        return Object.freeze({ ...seat, category: source.category, seatType: source.seatType });
      }),
    );
  };
}

module.exports = getSeatAvailability;

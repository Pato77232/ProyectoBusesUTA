const { descriptor } = require('../../../shared/seat-type-descriptor');
const BookingTripIntegrityError = require('../domain/booking-trip-integrity-error');
const { createAvailabilityRequest } = require('../domain/availability-request');
const commercialAvailabilityTrip = require('../domain/commercial-availability-trip');
const { BookingValidationError } = require('../domain/booking-error');
const BookingServiceUnavailableError = require('../domain/booking-service-unavailable-error');
module.exports = function routeSheetAvailabilityCatalog({ tripQueries }) {
  if (typeof tripQueries?.findBookableForSegment !== 'function')
    throw new TypeError('Se requiere el catálogo de viajes por tramo.');
  return Object.freeze({
    async findBookableForSegment(input) {
      const request = createAvailabilityRequest(input);
      let snapshot;
      try {
        snapshot = await (
          tripQueries.findSeatDisplayForSegment || tripQueries.findBookableForSegment
        )(request);
      } catch (error) {
        if (error?.code === 'COMMERCIAL_TRIP_INVALID') throw new BookingValidationError();
        if (error?.code === 'COMMERCIAL_TRIP_SOURCE_UNAVAILABLE')
          throw new BookingServiceUnavailableError();
        throw error;
      }
      if (snapshot === null) return null;
      const trip = commercialAvailabilityTrip(snapshot, request);
      if (snapshot.seatTypesVersion === undefined && !Array.isArray(snapshot.seats)) return trip;
      try {
        if (
          (snapshot.seatTypesVersion !== undefined && snapshot.seatTypesVersion !== 1) ||
          !Array.isArray(snapshot.seats) ||
          snapshot.seats.length !== trip.seatIds.length ||
          new Set(snapshot.seats.map((s) => s.seatId)).size !== trip.seatIds.length
        )
          throw new Error();
        const seats = snapshot.seats.map((seat) => {
          if (!trip.seatIds.includes(seat.seatId) || !['NORMAL', 'VIP'].includes(seat.category))
            throw new Error();
          return Object.freeze({
            seatId: seat.seatId,
            category: seat.category,
            seatType: descriptor(seat.seatType, seat.category, {
              legacy: snapshot.seatTypesVersion === undefined,
            }),
          });
        });
        return Object.freeze({
          ...trip,
          ...(snapshot.seatTypesVersion === 1 && { seatTypesVersion: 1 }),
          seats: Object.freeze(seats),
        });
      } catch {
        throw new BookingTripIntegrityError();
      }
    },
  });
};

const { SEAT_STATUSES } = require('../domain/seat-availability');
const BookingServiceUnavailableError = require('../domain/booking-service-unavailable-error');

module.exports =
  ({ getSeatAvailability }) =>
  async (input) => {
    const seats = await getSeatAvailability(input);
    if (!Array.isArray(seats)) throw new BookingServiceUnavailableError();
    return seats.filter((seat) => seat.status === SEAT_STATUSES.AVAILABLE).length;
  };

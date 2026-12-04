const TicketError = require('../domain/ticket-error');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEMPORARY = new Set(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', '57P01', '57P02', '57P03']);

function fail(error) {
  if (error instanceof TicketError) throw error;
  const unavailable =
    TEMPORARY.has(error?.code) ||
    error?.code === 'BOOKING_TICKET_QUERY_UNAVAILABLE' ||
    error?.code === 'BOOKING_TRIP_SERVICE_UNAVAILABLE';
  throw new TicketError(unavailable ? 'TICKET_UNAVAILABLE' : undefined);
}

function createGetDriverPassengerManifest({
  driverTrips,
  soldBookings,
  seatMapQueries,
  ticketRepository,
}) {
  if (
    typeof driverTrips?.findForDriver !== 'function' ||
    typeof soldBookings?.findSoldPassengersForTrip !== 'function' ||
    typeof seatMapQueries?.findSeatMap !== 'function' ||
    typeof ticketRepository?.findBoardingStatesForTrip !== 'function'
  )
    throw new TypeError('Faltan las consultas para la hoja de pasajeros del chofer.');

  return async function getDriverPassengerManifest(input) {
    const { tripId, driverId, cooperativeId } = input ?? {};
    if (!UUID.test(tripId ?? '') || !UUID.test(driverId ?? '') || !UUID.test(cooperativeId ?? ''))
      throw new TicketError('DRIVER_PASSENGER_MANIFEST_NOT_FOUND');

    try {
      const trip = await driverTrips.findForDriver({ tripId, driverId, cooperativeId });
      if (!trip) throw new TicketError('DRIVER_PASSENGER_MANIFEST_NOT_FOUND');
      if (!['SCHEDULED', 'IN_PROGRESS', 'FINISHED'].includes(trip.status)) throw new TicketError();
      const sales = await soldBookings.findSoldPassengersForTrip({ tripId, cooperativeId });
      if (!Array.isArray(sales)) throw new TicketError();
      const seatLabels = new Map();
      for (const sale of sales) {
        if (
          sale?.tripId !== tripId ||
          !Number.isSafeInteger(sale.fromPosition) ||
          !Number.isSafeInteger(sale.toPosition) ||
          sale.fromPosition < 0 ||
          sale.fromPosition >= sale.toPosition ||
          !Array.isArray(sale.passengers) ||
          !sale.passengers.length
        )
          throw new TicketError();
        const key = `${sale.fromPosition}:${sale.toPosition}`;
        if (!seatLabels.has(key)) {
          const seats = await seatMapQueries.findSeatMap({
            tripId,
            fromPosition: sale.fromPosition,
            toPosition: sale.toPosition,
          });
          const labels = new Map(seats.map(({ seatId, label }) => [seatId, label]));
          if (labels.size !== seats.length) throw new TicketError();
          seatLabels.set(key, labels);
        }
      }

      const boardings = await ticketRepository.findBoardingStatesForTrip({
        tripId,
        cooperativeId,
      });
      const boardedAt = new Map();
      if (!Array.isArray(boardings)) throw new TicketError();
      for (const boarding of boardings) {
        const key = `${boarding.bookingId}:${boarding.seatId}`;
        if (boardedAt.has(key)) throw new TicketError();
        boardedAt.set(key, boarding.boardedAt);
      }

      const passengers = [];
      const passengerKeys = new Set();
      for (const sale of sales) {
        const labels = seatLabels.get(`${sale.fromPosition}:${sale.toPosition}`);
        for (const passenger of sale.passengers) {
          const passengerKey = `${sale.bookingId}:${passenger.seatId}`;
          if (passengerKeys.has(passengerKey)) throw new TicketError();
          passengerKeys.add(passengerKey);
          const seatNumber = labels.get(passenger.seatId);
          if (
            !Number.isSafeInteger(seatNumber) ||
            typeof passenger.fullName !== 'string' ||
            !passenger.fullName.trim()
          )
            throw new TicketError();
          const markedAt = boardedAt.get(passengerKey);
          passengers.push(
            Object.freeze({
              fullName: passenger.fullName,
              seatNumber,
              boardingStatus: markedAt
                ? 'BOARDED'
                : trip.status === 'FINISHED'
                  ? 'NOT_BOARDED'
                  : 'PENDING',
            }),
          );
        }
      }
      if ([...boardedAt.keys()].some((key) => !passengerKeys.has(key))) throw new TicketError();
      passengers.sort(
        (a, b) => a.seatNumber - b.seatNumber || a.fullName.localeCompare(b.fullName),
      );
      return Object.freeze({
        tripId,
        tripStatus: trip.status,
        passengers: Object.freeze(passengers),
      });
    } catch (error) {
      fail(error);
    }
  };
}

module.exports = createGetDriverPassengerManifest;

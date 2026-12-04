const TicketError = require('../domain/ticket-error');

function createViewDriverOnboardTickets({ soldBookings, driverTrips, viewOwnerTickets }) {
  return async function viewDriverOnboardTickets({ bookingId, driverId, cooperativeId }) {
    if (
      typeof bookingId !== 'string' ||
      typeof driverId !== 'string' ||
      typeof cooperativeId !== 'string'
    )
      throw new TicketError('TICKET_QUERY_INVALID');
    const ownerId = `counter:${cooperativeId.toLowerCase()}`;
    let sale;
    try {
      sale = await soldBookings.findSoldForOwner({ bookingId, ownerId });
    } catch {
      throw new TicketError('TICKET_UNAVAILABLE');
    }
    // Las ventas de boletería comparten propietario: el chofer solo ve las suyas a bordo,
    // que no contienen datos personales.
    if (
      !sale ||
      sale.cooperativeId.toLowerCase() !== cooperativeId.toLowerCase() ||
      !sale.passengers.every((passenger) => passenger.kind === 'ONBOARD')
    )
      throw new TicketError('TICKET_NOT_FOUND');
    const trip = await driverTrips.findForDriver({
      tripId: sale.tripId,
      cooperativeId: sale.cooperativeId,
      driverId,
    });
    if (!trip || trip.status !== 'IN_PROGRESS') throw new TicketError('TICKET_NOT_FOUND');
    return viewOwnerTickets({ bookingId, ownerId });
  };
}

module.exports = createViewDriverOnboardTickets;

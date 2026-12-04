const TicketError = require('../domain/ticket-error');
const { boardingCode } = require('../domain/boarding-code');

// CRF-000069: el personal de la cooperativa valida el QR del boleto al abordar.
const STAFF_ROLES = Object.freeze(['CLERK', 'COOPERATIVE_ADMIN']);
// CRF-000030 T4: el chofer valida solo boletos de su viaje asignado y en curso.
const DRIVER_ROLE = 'DRIVER';

function staffCooperative(actor, driverTrips) {
  const cooperativeId = actor?.cooperative_id;
  const driverAllowed =
    actor?.role === DRIVER_ROLE && typeof driverTrips?.findForDriver === 'function';
  if (
    !(STAFF_ROLES.includes(actor?.role) || driverAllowed) ||
    typeof cooperativeId !== 'string' ||
    !cooperativeId
  )
    throw new TicketError('BOARDING_FORBIDDEN');
  return cooperativeId;
}

/**
 * CRF-000030 T4. El chofer solo valida boletos de su viaje (otro viaje responde como
 * inexistente) y con el viaje en curso. Para todos, un viaje finalizado ya no admite
 * abordajes (decisión de Edwin del 03/12/2026).
 */
async function assertTripOpen({ driverTrips, actor, sale }) {
  const target = { tripId: sale.tripId, cooperativeId: sale.cooperativeId };
  if (actor.role !== DRIVER_ROLE) {
    if (typeof driverTrips?.findStatus !== 'function') return;
    const status = await driverTrips.findStatus(target);
    if (status === 'FINISHED') throw new TicketError('BOARDING_TRIP_FINISHED');
    return;
  }
  const trip = await driverTrips.findForDriver({ ...target, driverId: actor.id });
  if (!trip) throw new TicketError('BOARDING_TICKET_NOT_FOUND');
  if (trip.status === 'FINISHED') throw new TicketError('BOARDING_TRIP_FINISHED');
  if (trip.status !== 'IN_PROGRESS') throw new TicketError('BOARDING_TRIP_NOT_IN_PROGRESS');
}

const iso = (value) => new Date(value).toISOString();

function boardingView({ ticket, sale, boardedAt }) {
  const index = sale.passengers.findIndex((passenger) => passenger.seatId === ticket.seatId);
  if (index < 0) throw new TicketError();
  return Object.freeze({
    status: 'BOARDED',
    code: ticket.code,
    boardedAt: iso(boardedAt),
    passenger: Object.freeze({
      fullName:
        sale.passengers[index].kind === 'ONBOARD'
          ? 'Pasajero a bordo'
          : sale.passengers[index].fullName,
      number: index + 1,
      total: sale.passengers.length,
    }),
    trip: Object.freeze({
      departureDate: sale.trip.departureDate,
      origin: sale.trip.origin.locationKey,
      departureAt: sale.trip.origin.departureAt,
      destination: sale.trip.destination.locationKey,
      arrivalAt: sale.trip.destination.arrivalAt,
    }),
  });
}

/**
 * Valida un boleto de la cooperativa de la sesión y lo marca abordado una sola vez.
 * Un boleto inexistente, no vendido o de otra cooperativa responde lo mismo (404).
 */
function createValidateBoarding({ ticketRepository, soldBookings, driverTrips, clock }) {
  return async function validateBoarding({ qr, actor }) {
    if (typeof soldBookings?.findSoldForBoarding !== 'function')
      throw new TypeError('Falta la lectura de ventas para validar abordajes.');
    const cooperativeId = staffCooperative(actor, driverTrips);
    const code = boardingCode(qr);
    const ticket = await ticketRepository.findByCodeForCooperative({ code, cooperativeId });
    if (!ticket) throw new TicketError('BOARDING_TICKET_NOT_FOUND');
    const sale = await soldBookings.findSoldForBoarding({
      bookingId: ticket.bookingId,
      cooperativeId: ticket.cooperativeId,
    });
    if (!sale) throw new TicketError('BOARDING_TICKET_NOT_FOUND');
    await assertTripOpen({ driverTrips, actor, sale });
    if (ticket.boardedAt)
      return { status: 'ALREADY_BOARDED', code, boardedAt: iso(ticket.boardedAt) };
    const marked = await ticketRepository.markBoarded({
      ticketId: ticket.id,
      boardedAt: clock(),
      boardedBy: actor.id,
    });
    if (!marked) {
      const boardedAt = await ticketRepository.findBoardedAt(ticket.id);
      return { status: 'ALREADY_BOARDED', code, boardedAt: iso(boardedAt) };
    }
    return boardingView({ ticket, sale, boardedAt: marked.boardedAt });
  };
}

module.exports = createValidateBoarding;

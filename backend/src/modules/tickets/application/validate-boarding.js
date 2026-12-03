const TicketError = require('../domain/ticket-error');
const { boardingCode } = require('../domain/boarding-code');

// CRF-000069: el personal de la cooperativa valida el QR del boleto al abordar.
const STAFF_ROLES = Object.freeze(['CLERK', 'COOPERATIVE_ADMIN']);

function staffCooperative(actor) {
  const cooperativeId = actor?.cooperative_id;
  if (!STAFF_ROLES.includes(actor?.role) || typeof cooperativeId !== 'string' || !cooperativeId)
    throw new TicketError('BOARDING_FORBIDDEN');
  return cooperativeId;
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
      fullName: sale.passengers[index].fullName,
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
function createValidateBoarding({ ticketRepository, soldBookings, clock }) {
  return async function validateBoarding({ qr, actor }) {
    if (typeof soldBookings?.findSoldForBoarding !== 'function')
      throw new TypeError('Falta la lectura de ventas para validar abordajes.');
    const cooperativeId = staffCooperative(actor);
    const code = boardingCode(qr);
    const ticket = await ticketRepository.findByCodeForCooperative({ code, cooperativeId });
    if (!ticket) throw new TicketError('BOARDING_TICKET_NOT_FOUND');
    const sale = await soldBookings.findSoldForBoarding({
      bookingId: ticket.bookingId,
      cooperativeId: ticket.cooperativeId,
    });
    if (!sale) throw new TicketError('BOARDING_TICKET_NOT_FOUND');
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

const {
  request,
  ownerRequest,
  soldBookingTicket,
  soldBookingTicketForOwner,
  soldBookingTicketWithTrip,
} = require('../domain/sold-booking-ticket');
const ErrorType = require('../domain/booking-ticket-error');
const TEMPORARY = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  '57P01',
  '57P02',
  '57P03',
  '40001',
  '40P01',
  '53300',
]);
async function classified(read) {
  try {
    return await read();
  } catch (error) {
    if (error instanceof ErrorType) throw error;
    throw new ErrorType(
      TEMPORARY.has(error?.code)
        ? 'BOOKING_TICKET_QUERY_UNAVAILABLE'
        : 'BOOKING_TICKET_DATA_INTEGRITY_ERROR',
    );
  }
}
function createBookingTicketQueries({ reader }) {
  if (
    typeof reader?.findSoldCandidate !== 'function' ||
    typeof reader?.findSoldCandidateForOwner !== 'function'
  )
    throw new TypeError('Se requiere una fuente persistida de ventas.');
  return Object.freeze({
    async findSoldForTicket(input) {
      const target = request(input);
      return classified(async () =>
        soldBookingTicket(await reader.findSoldCandidate(target), target),
      );
    },
    // CRF-000069: lectura de solo consulta para validar el abordaje (cooperativa del boleto).
    async findSoldForBoarding(input) {
      const target = request(input);
      return classified(async () =>
        soldBookingTicketWithTrip(await reader.findSoldCandidate(target), target),
      );
    },
    async findSoldForOwner(input) {
      const target = ownerRequest(input);
      return classified(async () =>
        soldBookingTicketForOwner(await reader.findSoldCandidateForOwner(target), target),
      );
    },
    async findSoldPassengersForTrip(input) {
      if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).length !== 2 ||
        typeof input.tripId !== 'string' ||
        !input.tripId.trim() ||
        typeof input.cooperativeId !== 'string' ||
        !input.cooperativeId.trim()
      )
        throw new ErrorType('BOOKING_TICKET_QUERY_INVALID');
      if (typeof reader.findSoldCandidatesForTrip !== 'function')
        throw new ErrorType('BOOKING_TICKET_DATA_INTEGRITY_ERROR');
      return classified(async () => {
        const rows = await reader.findSoldCandidatesForTrip(input);
        if (!Array.isArray(rows)) throw new ErrorType();
        return Object.freeze(
          rows.map((row) => {
            if (!row || typeof row.bookingId !== 'string') throw new ErrorType();
            const sale = soldBookingTicket(row, {
              bookingId: row.bookingId,
              cooperativeId: input.cooperativeId,
            });
            if (!sale) throw new ErrorType();
            return Object.freeze({
              bookingId: sale.bookingId,
              tripId: sale.tripId,
              fromPosition: sale.fromPosition,
              toPosition: sale.toPosition,
              passengers: Object.freeze(
                sale.passengers.map(({ seatId, fullName, kind, totalPriceCents }) =>
                  Object.freeze({
                    seatId,
                    fullName: kind === 'ONBOARD' ? 'Pasajero a bordo' : fullName,
                    // CRF-000030 T7: el importe solo se informa en la venta a bordo (efectivo).
                    ...(kind === 'ONBOARD' && { kind, totalPriceCents }),
                  }),
                ),
              ),
            });
          }),
        );
      });
    },
  });
}
module.exports = createBookingTicketQueries;

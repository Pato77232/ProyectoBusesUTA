const TicketError = require('../domain/ticket-error');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = Object.freeze(['BOARDED', 'NOT_BOARDED']);

function onboardSales(sales) {
  if (!Array.isArray(sales)) throw new TicketError();
  const onboard = sales.flatMap((sale) =>
    (sale?.passengers ?? []).filter((passenger) => passenger?.kind === 'ONBOARD'),
  );
  if (onboard.some(({ totalPriceCents }) => !Number.isSafeInteger(totalPriceCents)))
    throw new TicketError();
  return {
    onboardSales: onboard.length,
    onboardCashCents: onboard.reduce((sum, { totalPriceCents }) => sum + totalPriceCents, 0),
  };
}

/**
 * CRF-000030 T7: reporte del viaje finalizado para el chofer asignado. Reutiliza la hoja de
 * pasajeros (T6) y suma las ventas a bordo; no expone cédula, correo del pasajero ni QR.
 */
function createGetDriverTripReport({ driverTrips, soldBookings, getDriverPassengerManifest }) {
  if (
    typeof driverTrips?.findDetailForDriver !== 'function' ||
    typeof soldBookings?.findSoldPassengersForTrip !== 'function' ||
    typeof getDriverPassengerManifest !== 'function'
  )
    throw new TypeError('Faltan las consultas para el reporte del viaje.');

  return async function getDriverTripReport(input) {
    const { tripId, driverId, cooperativeId } = input ?? {};
    if (!UUID.test(tripId ?? '') || !UUID.test(driverId ?? '') || !UUID.test(cooperativeId ?? ''))
      throw new TicketError('DRIVER_PASSENGER_MANIFEST_NOT_FOUND');
    let trip;
    try {
      trip = await driverTrips.findDetailForDriver({ tripId, driverId, cooperativeId });
    } catch {
      throw new TicketError('TICKET_UNAVAILABLE');
    }
    if (!trip) throw new TicketError('DRIVER_PASSENGER_MANIFEST_NOT_FOUND');
    if (trip.status !== 'FINISHED') throw new TicketError('DRIVER_TRIP_REPORT_NOT_FINISHED');
    const manifest = await getDriverPassengerManifest({ tripId, driverId, cooperativeId });
    if (manifest.passengers.some(({ boardingStatus }) => !STATUS.includes(boardingStatus)))
      throw new TicketError();
    let sales;
    try {
      sales = await soldBookings.findSoldPassengersForTrip({ tripId, cooperativeId });
    } catch {
      throw new TicketError('TICKET_UNAVAILABLE');
    }
    const boarded = manifest.passengers.filter((p) => p.boardingStatus === 'BOARDED').length;
    return Object.freeze({
      trip: Object.freeze({
        tripId: trip.tripId,
        origin: trip.origin,
        destination: trip.destination,
        departureAt: trip.departureAt,
        arrivalAt: trip.arrivalAt,
        plate: trip.plate,
        driverEmail: trip.driverEmail,
        startedAt: trip.startedAt,
        finishedAt: trip.finishedAt,
      }),
      totals: Object.freeze({
        sold: manifest.passengers.length,
        boarded,
        notBoarded: manifest.passengers.length - boarded,
        ...onboardSales(sales),
      }),
      passengers: manifest.passengers,
    });
  };
}

module.exports = createGetDriverTripReport;

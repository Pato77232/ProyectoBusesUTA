const { randomUUID } = require('node:crypto');
const logger = require('../../shared/logger');
const createIssueOwnerTickets = require('./application/issue-owner-tickets');
const createViewOwnerTickets = require('./application/view-owner-tickets');
const PgTicketRepository = require('./infrastructure/pg-ticket.repository');
const randomTicketCode = require('./infrastructure/random-ticket-code');
const createSvgQrRenderer = require('./infrastructure/svg-qr-renderer');
const createTicketRouter = require('./interfaces/ticket-router');
const createGetGoogleWalletLink = require('./application/get-google-wallet-link');
const createValidateBoarding = require('./application/validate-boarding');
const createGetDriverPassengerManifest = require('./application/get-driver-passenger-manifest');
const createViewDriverOnboardTickets = require('./application/view-driver-onboard-tickets');
const createGetDriverTripReport = require('./application/get-driver-trip-report');
const { readGoogleWalletConfig } = require('./infrastructure/google-wallet-config');

/**
 * API pública de Boletos. `soldBookings` es la lectura de ventas de Reservas
 * (createBookingTicketQueries), entregada por la composición del servidor; `driverTrips`, la
 * lectura de viajes del chofer de Hojas de ruta (CRF-000030). Sin `auth`
 * no se crean rutas HTTP.
 */
function createTicketsModule({
  pool,
  auth,
  soldBookings,
  driverTrips,
  seatMapQueries,
  clock = () => new Date(),
  qrRenderer = createSvgQrRenderer(),
  env = process.env,
  warn = (message) => logger.warn(message),
  googleWallet = readGoogleWalletConfig(env, { warn }),
} = {}) {
  const ticketRepository = new PgTicketRepository({ pool });
  const issueOwnerTickets = createIssueOwnerTickets({
    soldBookings,
    ticketRepository,
    newTicketId: randomUUID,
    newTicketCode: () => randomTicketCode(),
    clock,
  });
  const viewOwnerTickets = createViewOwnerTickets({ issueOwnerTickets, qrRenderer });
  const viewDriverOnboardTickets = createViewDriverOnboardTickets({
    soldBookings,
    driverTrips,
    viewOwnerTickets,
  });
  const getGoogleWalletLink = createGetGoogleWalletLink({ issueOwnerTickets, googleWallet });
  // CRF-000069: validación del QR al abordar por el personal de la cooperativa.
  // CRF-000030 T4: con `driverTrips` (Hojas de ruta) también valida el chofer de su viaje en curso.
  const validateBoarding = createValidateBoarding({
    ticketRepository,
    soldBookings,
    driverTrips,
    clock,
  });
  const getDriverPassengerManifest =
    typeof driverTrips?.findForDriver === 'function' &&
    typeof soldBookings?.findSoldPassengersForTrip === 'function' &&
    typeof seatMapQueries?.findSeatMap === 'function'
      ? createGetDriverPassengerManifest({
          driverTrips,
          soldBookings,
          seatMapQueries,
          ticketRepository,
        })
      : undefined;
  const getDriverTripReport =
    getDriverPassengerManifest && typeof driverTrips?.findDetailForDriver === 'function'
      ? createGetDriverTripReport({ driverTrips, soldBookings, getDriverPassengerManifest })
      : undefined;
  return Object.freeze({
    issueOwnerTickets,
    viewOwnerTickets,
    getGoogleWalletLink,
    validateBoarding,
    getDriverPassengerManifest,
    getDriverTripReport,
    viewDriverOnboardTickets,
    router: auth
      ? createTicketRouter({
          auth,
          viewOwnerTickets,
          getGoogleWalletLink,
          validateBoarding,
          getDriverPassengerManifest,
          getDriverTripReport,
          viewDriverOnboardTickets,
          googleWalletEnabled: googleWallet.enabled === true,
        })
      : undefined,
  });
}

module.exports = { createTicketsModule };

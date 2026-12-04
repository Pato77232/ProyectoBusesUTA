const express = require('express');

// CRF-000069: hora del primer abordaje en horario de Ecuador para el mensaje del 409.
const ecuadorTime = new Intl.DateTimeFormat('es-EC', {
  timeZone: 'America/Guayaquil',
  dateStyle: 'short',
  timeStyle: 'short',
});

function alreadyBoarded(boarding) {
  const when = ecuadorTime.format(new Date(boarding.boardedAt));
  // «a. m.» ya termina en punto: no se agrega otro.
  const message = `Este boleto ya se usó para abordar el ${when}${when.endsWith('.') ? '' : '.'}`;
  return {
    error: { code: 'BOARDING_ALREADY_USED', message },
    boarding,
  };
}

/**
 * Rutas de Boletos para el CUSTOMER autenticado y la reimpresión de boletería del CLERK.
 * El propietario sale de la sesión verificada; el navegador solo indica qué reserva quiere ver.
 */
function createTicketRouter({
  auth,
  viewOwnerTickets,
  getGoogleWalletLink,
  validateBoarding,
  getDriverPassengerManifest,
  getDriverTripReport,
  viewDriverOnboardTickets,
  googleWalletEnabled,
}) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // CRF-000069: el oficinista o el administrador validan el QR del boleto al abordar.
  // La cooperativa sale de la sesión; el cuerpo solo trae el texto leído del QR.
  if (validateBoarding)
    router.post(
      '/boardings',
      auth.authenticate,
      // CRF-000030 T4: el chofer valida solo boletos de su viaje en curso (lo decide el caso de uso).
      auth.authorize('CLERK', 'COOPERATIVE_ADMIN', 'DRIVER'),
      auth.csrfProtection,
      async (req, res) => {
        const boarding = await validateBoarding({ qr: req.body?.qr, actor: req.auth?.user });
        if (boarding.status === 'ALREADY_BOARDED')
          return res.status(409).json(alreadyBoarded(boarding));
        res.json({ boarding });
      },
    );
  if (getDriverPassengerManifest)
    router.get(
      '/driver/trips/:tripId/passengers',
      auth.authenticate,
      auth.authorize('DRIVER'),
      async (req, res) => {
        const user = req.auth?.user;
        res.json(
          await getDriverPassengerManifest({
            tripId: req.params.tripId,
            driverId: user?.id,
            cooperativeId: user?.cooperative_id,
          }),
        );
      },
    );
  // CRF-000030 T7: reporte imprimible del viaje finalizado.
  if (getDriverTripReport)
    router.get(
      '/driver/trips/:tripId/report',
      auth.authenticate,
      auth.authorize('DRIVER'),
      async (req, res) => {
        const user = req.auth?.user;
        res.json(
          await getDriverTripReport({
            tripId: req.params.tripId,
            driverId: user?.id,
            cooperativeId: user?.cooperative_id,
          }),
        );
      },
    );
  if (viewDriverOnboardTickets)
    router.get(
      '/driver/bookings/:bookingId',
      auth.authenticate,
      auth.authorize('DRIVER'),
      async (req, res) => {
        const user = req.auth?.user;
        res.json(
          await viewDriverOnboardTickets({
            bookingId: req.params.bookingId,
            driverId: user?.id,
            cooperativeId: user?.cooperative_id,
          }),
        );
      },
    );
  // BOOK-CAJA-02: el oficinista ve y reimprime los boletos de las ventas de boletería de su
  // cooperativa. El propietario `counter:<cooperativa>` sale de la sesión, nunca de la URL.
  router.get(
    '/counter/bookings/:bookingId',
    auth.authenticate,
    auth.authorize('CLERK'),
    async (req, res) => {
      const cooperativeId = req.auth?.user?.cooperative_id;
      res.json(
        await viewOwnerTickets({
          bookingId: req.params.bookingId,
          ownerId:
            typeof cooperativeId === 'string' ? `counter:${cooperativeId.toLowerCase()}` : '',
        }),
      );
    },
  );
  router.use(auth.authenticate, auth.authorize('CUSTOMER'));
  // BOLETOS-03: Google Wallet. Sin configuración, el estado responde deshabilitado.
  router.get('/google-wallet/status', (req, res) => {
    res.json({ enabled: googleWalletEnabled === true });
  });
  router.get('/bookings/:bookingId/tickets/:ticketId/google-wallet', async (req, res) => {
    res.json(
      await getGoogleWalletLink({
        bookingId: req.params.bookingId,
        ticketId: req.params.ticketId,
        ownerId: req.auth?.user?.id,
      }),
    );
  });
  router.get('/bookings/:bookingId', async (req, res) => {
    res.json(
      await viewOwnerTickets({ bookingId: req.params.bookingId, ownerId: req.auth?.user?.id }),
    );
  });
  return router;
}

module.exports = createTicketRouter;

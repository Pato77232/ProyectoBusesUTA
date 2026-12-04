const express = require('express');
const notFoundHandler = require('./shared/middlewares/not-found-handler');
const errorHandler = require('./shared/middlewares/error-handler');

const createPlacesRouter = require('./modules/places/router');

const API_PREFIX = '/api/v1';

/**
 * Composición de Express. Punto único de montaje de middlewares y rutas.
 * Los módulos exponen sus rutas por su API pública y se registran aquí.
 */
function createApp({
  auth,
  tenants,
  fleet,
  frequencies,
  routeSheets,
  paymentReview,
  payments,
  bookings,
  search,
  advertising,
  tickets,
  pool,
  trustProxy = false,
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', 'loopback');
  // También protege los errores JSON que ocurren antes de entrar al router privado.
  if (bookings) {
    app.use(`${API_PREFIX}/bookings`, (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    });
  }
  if (bookings?.benefitRequestRouter)
    app.use(API_PREFIX + '/booking-benefit-requests', (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    });
  // El alta de Fleet autentica antes de consumir cualquier cuerpo, incluido JSON inválido.
  if (fleet?.busCatalogRouter) app.use(`${API_PREFIX}/bus-catalogs`, fleet.busCatalogRouter);
  if (fleet?.busRouter) app.use(`${API_PREFIX}/buses`, fleet.busRouter);
  app.use(express.json());

  app.get(`${API_PREFIX}/health`, async (req, res) => {
    if (pool) await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  if (pool) app.use(API_PREFIX + '/places', createPlacesRouter(pool));

  if (auth) app.use(`${API_PREFIX}/auth`, auth.router);

  if (auth?.cooperativeAdminRouter)
    app.use(`${API_PREFIX}/cooperatives`, auth.cooperativeAdminRouter);

  if (tenants) app.use(`${API_PREFIX}/cooperatives`, tenants.router);

  if (fleet) app.use(`${API_PREFIX}/bus-groups`, fleet.router);

  if (fleet?.seatTypeRouter) app.use(`${API_PREFIX}/seat-types`, fleet.seatTypeRouter);

  if (fleet?.seatLayoutRouter) app.use(`${API_PREFIX}/seat-layouts`, fleet.seatLayoutRouter);

  if (frequencies) app.use(`${API_PREFIX}/frequencies`, frequencies.router);

  if (routeSheets) app.use(`${API_PREFIX}/route-sheets`, routeSheets.router);

  if (paymentReview) app.use(`${API_PREFIX}/payment-proofs`, paymentReview.router);

  if (payments) app.use(`${API_PREFIX}/payment-proofs`, payments.router);

  if (bookings) app.use(`${API_PREFIX}/bookings`, bookings.router);
  if (search) app.use(`${API_PREFIX}/trips`, search.router);
  if (advertising) app.use(`${API_PREFIX}/advertising`, advertising.router);
  if (bookings?.benefitRequestRouter)
    app.use(API_PREFIX + '/booking-benefit-requests', bookings.benefitRequestRouter);
  if (bookings?.benefitReviewRouter)
    app.use(`${API_PREFIX}/booking-benefit-reviews`, bookings.benefitReviewRouter);
  if (bookings?.guestRouter) app.use(`${API_PREFIX}/guest/bookings`, bookings.guestRouter);
  if (bookings?.counterRouter) app.use(`${API_PREFIX}/counter`, bookings.counterRouter);
  if (bookings?.driverOnboardSalesRouter)
    app.use(`${API_PREFIX}/driver/onboard-sales`, bookings.driverOnboardSalesRouter);
  if (tickets?.router) app.use(`${API_PREFIX}/tickets`, tickets.router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;

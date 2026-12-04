const express = require('express');
const { bookingErrorBody } = require('./booking-error-body');
const DomainError = require('../../../shared/errors/domain-error');
const errors = require('../application/booking-errors');

const STATUS = Object.freeze({
  BOOKING_VALIDATION_ERROR: 400,
  BOOKING_TRIP_DATA_INTEGRITY_ERROR: 500,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  BOOKING_TRIP_UNAVAILABLE: 404,
  BOOKING_SEAT_CONFLICT: 409,
  BOOKING_ALREADY_EXISTS: 409,
  BOOKING_SUMMARY_CHANGED: 409,
  BOOKING_ZERO_TOTAL_UNSUPPORTED: 409,
  BOOKING_REQUEST_KEY_REUSED: 409,
  BOOKING_TRIP_SERVICE_UNAVAILABLE: 503,
  BOOKING_CASH_NOT_FOUND: 404,
  BOOKING_CASH_CONFLICT: 409,
  BOOKING_CASH_EXPIRED: 409,
  BOOKING_CASH_UNCERTAIN: 503,
});

function json(req, res, next) {
  if (!req.is('application/json'))
    return next(new DomainError('Se requiere un cuerpo JSON.', 'UNSUPPORTED_MEDIA_TYPE', 415));
  next();
}

function segment(query) {
  if (
    Object.keys(query).some((key) => !['tripId', 'fromPosition', 'toPosition'].includes(key)) ||
    typeof query.tripId !== 'string' ||
    ![query.fromPosition, query.toPosition].every(
      (value) => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value),
    )
  )
    throw new errors.BookingValidationError();
  return {
    tripId: query.tripId,
    fromPosition: Number(query.fromPosition),
    toPosition: Number(query.toPosition),
  };
}

/** CRF-000030 T5: venta a bordo. La cooperativa y el chofer salen de la sesión DRIVER. */
function createDriverOnboardSalesRouter({ auth, sales }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(auth.authenticate, auth.authorize('DRIVER'));
  router.get('/trips/:tripId', async (req, res) => {
    res.json({ trip: await sales.route(req.params.tripId, req.auth) });
  });
  router.get('/availability', async (req, res) => {
    res.json({ seats: await sales.availability(segment(req.query), req.auth) });
  });
  router.get('/seat-map', async (req, res) => {
    res.json({ seats: await sales.seatMap(segment(req.query), req.auth) });
  });
  router.post('/summary', auth.csrfProtection, json, async (req, res) => {
    res.json(await sales.summary(req.body, req.auth));
  });
  router.post('/bookings', auth.csrfProtection, json, async (req, res) => {
    const booking = await sales.create(req.body, req.get('Idempotency-Key'), req.auth);
    res.status(201).json({ booking });
  });
  router.post('/bookings/:bookingId/cash', auth.csrfProtection, json, async (req, res) => {
    res.json({ sale: await sales.confirmCash(req.params.bookingId, req.body, req.auth) });
  });
  router.use((error, req, res, next) => {
    const known = Object.values(errors).some((ErrorClass) => error instanceof ErrorClass);
    const status = STATUS[error.code];
    if (!known || !status) return next(error);
    res.status(status).json({ error: bookingErrorBody(error) });
  });
  return router;
}

module.exports = createDriverOnboardSalesRouter;

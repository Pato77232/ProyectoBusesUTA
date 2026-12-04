const express = require('express');
const { readBusMultipart } = require('./read-bus-multipart');
const validateBusPhotos = require('./validate-bus-photos');
const errors = require('../domain/bus-registration-error');
const queryErrors = require('../domain/bus-query-error');
const { BusStatusValidationError } = require('../domain/bus-status');

const STATUS = new Map([
  [errors.BusRegistrationForbiddenError, 403],
  [errors.BusRegistrationValidationError, 400],
  [errors.BusSeatLayoutNotFoundError, 400],
  [errors.BusGroupNotFoundError, 404],
  [errors.BusAlreadyExistsError, 409],
  [BusStatusValidationError, 400],
]);
// VALID-01 (CRF-000011): mismos mensajes que la interfaz para cada campo del registro.
const FIELD_MESSAGES = Object.freeze({
  plate: 'Usa tres letras, guion y cuatro dígitos, por ejemplo ABC-1234.',
  vin: 'Escribe el número de chasis.',
  unitNumber: 'Escribe un número de unidad entero mayor que cero.',
  bodyworkBrand: 'Escribe la marca de carrocería.',
  color: 'Escribe el color.',
  busGroupId: 'Elige un grupo.',
  seatLayoutId: 'Elige una plantilla de asientos.',
});
// FLEET-11: el cuerpo del cambio de estado es `{ "status": "INACTIVE" }`.
const STATUS_BODY_LIMIT = '1kb';

function createBusRouter({
  auth,
  createBus,
  listBuses,
  getBusDetails,
  getBusPhoto,
  changeBusStatus,
}) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  const sendPrivate = (res, next, action) => {
    res.set('Cache-Control', 'private, no-store');
    return action().catch(next);
  };

  router.get('/', auth.authenticate, auth.authorize('COOPERATIVE_ADMIN'), (req, res, next) =>
    sendPrivate(res, next, async () => {
      const buses = await listBuses(req.auth.user);
      res.status(200).json({ buses });
    }),
  );

  router.get(
    '/:busId/photos/:photoId',
    auth.authenticate,
    auth.authorize('COOPERATIVE_ADMIN'),
    (req, res, next) =>
      sendPrivate(res, next, async () => {
        const photo = await getBusPhoto(
          { busId: req.params.busId, photoId: req.params.photoId },
          req.auth.user,
        );
        res
          .status(200)
          .set('Content-Type', photo.contentType)
          .set('Content-Length', String(photo.bytes.length))
          .set('X-Content-Type-Options', 'nosniff')
          .send(photo.bytes);
      }),
  );

  router.get('/:busId', auth.authenticate, auth.authorize('COOPERATIVE_ADMIN'), (req, res, next) =>
    sendPrivate(res, next, async () => {
      const bus = await getBusDetails(req.params.busId, req.auth.user);
      res.status(200).json({ bus });
    }),
  );

  router.patch(
    '/:busId/status',
    auth.authenticate,
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    express.json({ limit: STATUS_BODY_LIMIT }),
    (req, res, next) =>
      sendPrivate(res, next, async () => {
        const bus = await changeBusStatus(
          { busId: req.params.busId, input: req.body },
          req.auth.user,
        );
        res.status(200).json({ bus });
      }),
  );

  router.post(
    '/',
    auth.authenticate,
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      const upload = await readBusMultipart(req);
      const photos = await validateBusPhotos(upload.photos);
      if (req.aborted || res.destroyed) throw new Error('Carga interrumpida.');
      const bus = await createBus({ data: upload.data, photos }, req.auth.user);
      res.status(201).json({ bus });
    },
  );
  router.use((error, req, res, next) => {
    // VALID-01: un dato inválido de un campo responde con ese campo y su mensaje. La placa con
    // formato inválido conserva el contrato de C-16 (BUS_PLATE_INVALID), que la interfaz asocia
    // al campo placa.
    if (
      error instanceof errors.BusRegistrationValidationError &&
      error.code === 'VALIDATION_ERROR' &&
      FIELD_MESSAGES[error.field]
    ) {
      const message = FIELD_MESSAGES[error.field];
      return res.status(400).json({ error: { code: error.code, message, field: error.field } });
    }
    if (error instanceof queryErrors.BusQueryForbiddenError) error.httpStatus = 403;
    if (
      error instanceof queryErrors.BusNotFoundError ||
      error instanceof queryErrors.BusPhotoNotFoundError
    ) {
      error.httpStatus = 404;
      error.code = 'BUS_NOT_FOUND';
      error.message = 'El bus no está disponible.';
    }
    for (const [Type, httpStatus] of STATUS) {
      if (error instanceof Type) error.httpStatus = httpStatus;
    }
    next(error);
  });
  return router;
}

module.exports = createBusRouter;

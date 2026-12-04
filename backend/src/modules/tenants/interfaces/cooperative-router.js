const express = require('express');
const CooperativeError = require('../domain/cooperative-error');
const createCooperativesCsv = require('./cooperatives-csv');
const ERRORS = {
  VALIDATION_ERROR: [400, 'Datos de cooperativa inválidos.'],
  ADMIN_VALIDATION_ERROR: [400, 'Datos del administrador inválidos.'],
  FORBIDDEN: [403, 'Acceso no permitido.'],
  COOPERATIVE_ALREADY_EXISTS: [409, 'Ya existe una cooperativa con ese RUC.'],
  COOPERATIVE_NOT_FOUND: [404, 'No se encontró la cooperativa.'],
  ADMIN_ALREADY_EXISTS: [409, 'Ya existe una cuenta con ese correo.'],
};
// VALID-01: mensaje específico del campo que falla, mostrado junto a él en la interfaz.
const FIELD_MESSAGES = {
  'cooperative.name': 'Ingresa el nombre de la cooperativa.',
  'cooperative.ruc': 'RUC inválido: revisa los 13 dígitos y el dígito verificador.',
  'cooperative.email': 'Correo de contacto inválido.',
  'cooperative.phone': 'Teléfono inválido: usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.',
  'cooperative.address': 'Dirección inválida.',
  'admin.email': 'Correo del administrador inválido.',
  'admin.password': 'La contraseña debe tener entre 15 y 128 caracteres.',
};
function errorBody(error) {
  const message = FIELD_MESSAGES[error.field] ?? ERRORS[error.code][1];
  return { code: error.code, message, ...(FIELD_MESSAGES[error.field] && { field: error.field }) };
}
function createRouter({
  registerCooperative,
  listCooperatives,
  listCooperativesForExport,
  getCooperative,
  updateCooperative,
  setCooperativeStatus,
  auth,
}) {
  const router = express.Router();
  router.get('/export.csv', auth.authenticate, auth.authorize('SYSTEM_ADMIN'), async (req, res) => {
    const cooperatives = await listCooperativesForExport(req.auth.user);
    res
      .set({
        'Cache-Control': 'no-store',
        'Content-Disposition': 'attachment; filename="cooperativas.csv"',
        'Content-Type': 'text/csv; charset=utf-8',
      })
      .send(createCooperativesCsv(cooperatives));
  });
  router.get('/', auth.authenticate, auth.authorize('SYSTEM_ADMIN'), async (req, res) => {
    const cooperatives = await listCooperatives(req.auth.user);
    res.set('Cache-Control', 'no-store').json({ cooperatives });
  });
  router.get('/:id', auth.authenticate, auth.authorize('SYSTEM_ADMIN'), async (req, res) => {
    const cooperative = await getCooperative(req.params.id, req.auth.user);
    res.set('Cache-Control', 'no-store').json({ cooperative });
  });
  router.patch(
    '/:id',
    auth.authenticate,
    auth.authorize('SYSTEM_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      const cooperative = await updateCooperative(req.params.id, req.body, req.auth.user);
      res.set('Cache-Control', 'no-store').json({ cooperative });
    },
  );
  router.patch(
    '/:id/status',
    auth.authenticate,
    auth.authorize('SYSTEM_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      const cooperative = await setCooperativeStatus(req.params.id, req.body, req.auth.user);
      res.set('Cache-Control', 'no-store').json({ cooperative });
    },
  );
  // TENANTS-02: alta conjunta `{ cooperative, admin }`; ya no existe el alta aislada.
  router.post(
    '/',
    auth.authenticate,
    auth.authorize('SYSTEM_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      const { cooperative, admin } = await registerCooperative(req.body, req.auth.user);
      res.set('Cache-Control', 'no-store').status(201).json({ cooperative, admin });
    },
  );
  router.use((error, req, res, next) => {
    if (!(error instanceof CooperativeError) || !ERRORS[error.code]) return next(error);
    res.status(ERRORS[error.code][0]).json({ error: errorBody(error) });
  });
  return router;
}
module.exports = createRouter;

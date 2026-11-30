const express = require('express');
const CooperativeError = require('../domain/cooperative-error');
const ERRORS = {
  VALIDATION_ERROR: [400, 'Datos de cooperativa inválidos.'],
  ADMIN_VALIDATION_ERROR: [400, 'Datos del administrador inválidos.'],
  FORBIDDEN: [403, 'Acceso no permitido.'],
  COOPERATIVE_ALREADY_EXISTS: [409, 'Ya existe una cooperativa con ese RUC.'],
  ADMIN_ALREADY_EXISTS: [409, 'Ya existe una cuenta con ese correo.'],
};
function createRouter({ registerCooperative, listCooperatives, auth }) {
  const router = express.Router();
  router.get('/', auth.authenticate, auth.authorize('SYSTEM_ADMIN'), async (req, res) => {
    const cooperatives = await listCooperatives(req.auth.user);
    res.set('Cache-Control', 'no-store').json({ cooperatives });
  });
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
    const [status, message] = ERRORS[error.code];
    res.status(status).json({ error: { code: error.code, message } });
  });
  return router;
}
module.exports = createRouter;

const express = require('express');
const CooperativeError = require('../domain/cooperative-error');
const { readLogoMultipart, validateLogo, LogoUploadError } = require('./logo-upload');

// CRF-000060: perfil de la cooperativa de la sesión, montado en /api/v1/cooperatives/me.
const ERRORS = {
  VALIDATION_ERROR: [400, 'Datos del perfil inválidos.'],
  FORBIDDEN: [403, 'Acceso no permitido.'],
  COOPERATIVE_NOT_FOUND: [404, 'No encontramos el perfil de tu cooperativa.'],
  INVALID_LOGO: [400, 'El logo debe ser una imagen PNG o JPEG válida de hasta 2000 × 2000 px.'],
  LOGO_TOO_LARGE: [413, 'El logo supera 1 MB.'],
  UNSUPPORTED_MEDIA_TYPE: [415, 'Envía el logo como archivo de formulario.'],
  PREVIOUS_LOGO_NOT_FOUND: [404, 'Tu cooperativa no tiene un logo anterior para restituir.'],
};
const FIELD_MESSAGES = {
  'profile.name': 'Ingresa un nombre de 2 a 120 caracteres.',
  'profile.phone': 'Teléfono inválido: usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.',
  'profile.address': 'La dirección admite hasta 200 caracteres.',
  'profile.description': 'La descripción admite hasta 500 caracteres.',
  'profile.primaryColor': 'Elige un color principal en formato #RRGGBB.',
  'profile.secondaryColor': 'Elige un color secundario en formato #RRGGBB.',
};
const STAFF = ['COOPERATIVE_ADMIN', 'CLERK', 'DRIVER'];

function errorBody(error) {
  const message = FIELD_MESSAGES[error.field] ?? ERRORS[error.code][1];
  return { code: error.code, message, ...(FIELD_MESSAGES[error.field] && { field: error.field }) };
}

function sendLogo(res, logo) {
  res
    .set({
      'Cache-Control': 'private, no-cache',
      'Content-Type': logo.contentType,
      'X-Content-Type-Options': 'nosniff',
    })
    .send(logo.bytes);
}

function createProfileRouter({
  getOwnProfile,
  updateOwnProfile,
  setOwnLogo,
  getOwnLogo,
  getOwnPreviousLogo,
  restoreOwnLogo,
  auth,
}) {
  const router = express.Router();
  const noStore = (res) => res.set('Cache-Control', 'no-store');
  const admin = [auth.authenticate, auth.authorize('COOPERATIVE_ADMIN')];

  router.get('/', auth.authenticate, auth.authorize(...STAFF), async (req, res) => {
    noStore(res).json({ profile: await getOwnProfile(req.auth.user) });
  });
  router.patch(
    '/',
    auth.authenticate,
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      noStore(res).json({ profile: await updateOwnProfile(req.body, req.auth.user) });
    },
  );
  router.put(
    '/logo',
    auth.authenticate,
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      const logo = await validateLogo(await readLogoMultipart(req));
      noStore(res).json({ profile: await setOwnLogo(logo, req.auth.user) });
    },
  );
  router.get('/logo', auth.authenticate, auth.authorize(...STAFF), async (req, res) => {
    sendLogo(res, await getOwnLogo(req.auth.user));
  });
  // CRF-000066: logo anterior y restitución, solo para el administrador de la cooperativa.
  router.get('/logo/previous', ...admin, async (req, res) => {
    sendLogo(res, await getOwnPreviousLogo(req.auth.user));
  });
  router.post('/logo/restore', ...admin, auth.csrfProtection, async (req, res) => {
    noStore(res).json({ profile: await restoreOwnLogo(req.auth.user) });
  });
  router.use((error, req, res, next) => {
    const known =
      (error instanceof CooperativeError || error instanceof LogoUploadError) && ERRORS[error.code];
    if (!known) return next(error);
    res.status(ERRORS[error.code][0]).json({ error: errorBody(error) });
  });
  return router;
}

module.exports = createProfileRouter;

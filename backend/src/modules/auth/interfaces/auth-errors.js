const AuthError = require('../domain/auth-error');
const { PROFILE_MESSAGES } = require('../domain/customer-profile');
const ERRORS = {
  INVALID_CREDENTIALS: [401, 'Credenciales inválidas.'],
  UNAUTHENTICATED: [401, 'Sesión inválida o vencida.'],
  FORBIDDEN: [403, 'Acceso no permitido.'],
  TOO_MANY_ATTEMPTS: [429, 'Demasiados intentos. Intenta más tarde.'],
  COOPERATIVE_NOT_FOUND: [404, 'Cooperativa no encontrada.'],
  REGISTRATION_CONFLICT: [409, 'No se pudo completar el registro.'],
  COOPERATIVE_INACTIVE: [409, 'La cooperativa está inactiva y no admite nuevas cuentas.'],
  INVALID_RESET_TOKEN: [400, 'El enlace de recuperación no es válido o ha vencido.'],
  // CRF-000023: perfil del cliente.
  VALIDATION_ERROR: [400, 'Revisa los datos e inténtalo de nuevo.'],
  PROFILE_IDENTIFICATION_TAKEN: [409, 'Esta cédula ya está registrada en otra cuenta.'],
  PROFILE_IDENTIFICATION_LOCKED: [409, 'La cédula de tu cuenta ya no se puede cambiar.'],
};
function authErrors(error, req, res, next) {
  if (!(error instanceof AuthError) || !ERRORS[error.code]) return next(error);
  const [status, generic] = ERRORS[error.code];
  const message =
    error.code === 'VALIDATION_ERROR' ? (PROFILE_MESSAGES[error.field] ?? generic) : generic;
  res
    .status(status)
    .json({ error: { code: error.code, message, ...(error.field ? { field: error.field } : {}) } });
}
module.exports = authErrors;

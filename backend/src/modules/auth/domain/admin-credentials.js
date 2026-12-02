// TENANTS-02 (CRF-000012): credenciales del administrador principal de una cooperativa nueva.
// Mismas reglas que el resto de altas: correo válido de hasta 254 caracteres y contraseña de
// 15 a 128 caracteres Unicode.
const AuthError = require('./auth-error');
const { normalizeEmail } = require('./identity');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;
const MIN_PASSWORD = 15;
const MAX_PASSWORD = 128;

function readAdminCredentials(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !['email', 'password'].includes(key)) ||
    typeof input.email !== 'string' ||
    typeof input.password !== 'string'
  )
    throw new AuthError('ADMIN_VALIDATION_ERROR');
  const email = normalizeEmail(input.email);
  const length = [...input.password].length;
  // VALID-01: se informa el primer campo inválido.
  if (email.length > MAX_EMAIL || !EMAIL_PATTERN.test(email))
    throw new AuthError('ADMIN_VALIDATION_ERROR', 'email');
  if (length < MIN_PASSWORD || length > MAX_PASSWORD)
    throw new AuthError('ADMIN_VALIDATION_ERROR', 'password');
  return Object.freeze({ email, password: input.password });
}

module.exports = { readAdminCredentials };

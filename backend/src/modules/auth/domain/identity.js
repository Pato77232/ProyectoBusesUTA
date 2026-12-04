const AuthError = require('./auth-error');
// CRF-000030: DRIVER es personal de una cooperativa, como el administrador y el oficinista.
const COOPERATIVE_ROLES = ['COOPERATIVE_ADMIN', 'CLERK', 'DRIVER'];
const ROLES = ['SYSTEM_ADMIN', ...COOPERATIVE_ROLES, 'CUSTOMER'];
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}
function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role, cooperative_id: user.cooperative_id };
}
function assertIdentity(user) {
  const internal = COOPERATIVE_ROLES.includes(user.role);
  if (!ROLES.includes(user.role) || internal !== Boolean(user.cooperative_id)) {
    throw new AuthError('UNAUTHENTICATED');
  }
}
module.exports = { normalizeEmail, publicUser, assertIdentity, ROLES, COOPERATIVE_ROLES };

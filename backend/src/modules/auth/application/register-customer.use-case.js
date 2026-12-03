const { normalizeEmail } = require('../domain/identity');
const { createEssentials } = require('../domain/customer-profile');
// CRF-000023: el registro incluye los datos fundamentales del perfil. Si no llegan (clientes
// de API previos), la cuenta se crea sin perfil y se le pide completarlo al iniciar sesión.
function createRegisterCustomer({ repository, hasher, today = () => '9999-12-31' }) {
  return async ({ email, password, profile = null }) => {
    const essentials = profile ? createEssentials(profile, { today: today() }) : null;
    const passwordHash = await hasher.hash(password);
    await repository.createCustomer({
      email: normalizeEmail(email),
      passwordHash,
      ...(essentials ? { profile: { ...essentials, billing: null } } : {}),
    });
  };
}
module.exports = createRegisterCustomer;

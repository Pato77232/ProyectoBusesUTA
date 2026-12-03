// CRF-000023 (C-23): lectura y guardado del perfil del cliente.
const AuthError = require('../domain/auth-error');
const { createCustomerProfile } = require('../domain/customer-profile');

function createCustomerProfiles({ repository, today }) {
  return Object.freeze({
    async read(user) {
      const profile = await repository.findCustomerProfile(user.id);
      return Object.freeze({
        email: user.email,
        profile,
        complete: Boolean(profile),
      });
    },
    async save(user, input) {
      const profile = createCustomerProfile(input, { today: today() });
      const current = await repository.findCustomerProfile(user.id);
      // La cédula identifica al cliente: una vez guardada no se cambia (spec D2).
      if (current && current.identificationNumber !== profile.identificationNumber)
        throw new AuthError('PROFILE_IDENTIFICATION_LOCKED', 'identificationNumber');
      await repository.saveCustomerProfile(user.id, profile);
      return this.read(user);
    },
  });
}

module.exports = createCustomerProfiles;

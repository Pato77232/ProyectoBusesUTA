const { readAdminCredentials } = require('../domain/admin-credentials');
const { publicUser } = require('../domain/identity');

/**
 * TENANTS-02: API pública para crear el administrador principal dentro de la transacción de
 * alta de la cooperativa. `prepare` valida y cifra fuera de la transacción (el cifrado es lento);
 * `insert` usa el ejecutor que recibe, para confirmarse o revertirse junto con la cooperativa.
 */
function createCooperativeAdminAccounts({ repository, hasher }) {
  return Object.freeze({
    async prepare(input) {
      const { email, password } = readAdminCredentials(input);
      return Object.freeze({ email, passwordHash: await hasher.hash(password) });
    },
    async insert(executor, { cooperativeId, email, passwordHash }) {
      const user = await repository.insertCooperativeAdmin(executor, {
        cooperativeId,
        email,
        passwordHash,
      });
      return publicUser(user);
    },
  });
}

module.exports = createCooperativeAdminAccounts;

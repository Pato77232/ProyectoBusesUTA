const { normalizeEmail, publicUser } = require('../domain/identity');

// CRF-000030 T1a: alta de un chofer en la cooperativa de quien lo crea.
function createDriver({ repository, hasher }) {
  return async ({ cooperativeId, email, password }) => {
    const passwordHash = await hasher.hash(password);
    const user = await repository.createDriver({
      cooperativeId,
      email: normalizeEmail(email),
      passwordHash,
    });
    return publicUser(user);
  };
}

module.exports = createDriver;

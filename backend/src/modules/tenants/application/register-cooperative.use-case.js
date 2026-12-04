const { readCooperativeRegistration } = require('../domain/cooperative-registration');
const CooperativeError = require('../domain/cooperative-error');

// Errores de la API pública de auth que se traducen a errores de este caso de uso.
const ADMIN_ERRORS = new Set(['ADMIN_VALIDATION_ERROR', 'ADMIN_ALREADY_EXISTS']);

function adminError(error) {
  if (!ADMIN_ERRORS.has(error?.code)) return error;
  return new CooperativeError(error.code, error.field ? `admin.${error.field}` : undefined);
}

/**
 * TENANTS-02: alta conjunta. Valida todo y cifra la contraseña antes de abrir la transacción;
 * el repositorio crea la cooperativa y la cuenta en la misma transacción.
 * `adminAccounts` es el puerto `cooperativeAdminAccounts` de la API pública de auth.
 */
function registerCooperative({ repository, adminAccounts }) {
  return async (input, actor) => {
    if (actor?.role !== 'SYSTEM_ADMIN') throw new CooperativeError('FORBIDDEN');
    const registration = readCooperativeRegistration(input);
    let account;
    try {
      account = await adminAccounts.prepare(registration.admin);
    } catch (error) {
      throw adminError(error);
    }
    try {
      return await repository.createWithAdmin(registration.cooperative, (executor, cooperativeId) =>
        adminAccounts.insert(executor, { ...account, cooperativeId }),
      );
    } catch (error) {
      throw adminError(error);
    }
  };
}

module.exports = registerCooperative;

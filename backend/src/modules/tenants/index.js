const registerCooperative = require('./application/register-cooperative.use-case');
const listCooperatives = require('./application/list-cooperatives.use-case');
const PgCooperativeRepository = require('./infrastructure/pg-cooperative.repository');
const createRouter = require('./interfaces/cooperative-router');
function createTenantsModule({ pool, auth, initializeSeatTypes }) {
  if (!auth?.cooperativeAdminAccounts)
    throw new Error('Tenants requiere cooperativeAdminAccounts de la API pública de auth.');
  const repository = new PgCooperativeRepository(pool, { initializeSeatTypes });
  return {
    router: createRouter({
      registerCooperative: registerCooperative({
        repository,
        adminAccounts: auth.cooperativeAdminAccounts,
      }),
      listCooperatives: listCooperatives({ repository }),
      auth,
    }),
  };
}
module.exports = {
  createTenantsModule,
  createPublicCooperativeQueries: require('./infrastructure/public-cooperative-queries'),
};

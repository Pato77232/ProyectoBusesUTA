const createCooperative = require('./application/create-cooperative.use-case');
const listCooperatives = require('./application/list-cooperatives.use-case');
const PgCooperativeRepository = require('./infrastructure/pg-cooperative.repository');
const createRouter = require('./interfaces/cooperative-router');
function createTenantsModule({ pool, auth, initializeSeatTypes }) {
  const repository = new PgCooperativeRepository(pool, { initializeSeatTypes });
  return {
    router: createRouter({
      createCooperative: createCooperative({ repository }),
      listCooperatives: listCooperatives({ repository }),
      auth,
    }),
  };
}
module.exports = {
  createTenantsModule,
  createPublicCooperativeQueries: require('./infrastructure/public-cooperative-queries'),
};

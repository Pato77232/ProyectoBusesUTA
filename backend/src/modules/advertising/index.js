const PgAdvertisingRepository = require('./infrastructure/pg-advertising-repository');
const createService = require('./application/advertising');
const createRouter = require('./interfaces/advertising-router');
module.exports = {
  createAdvertisingModule({ pool, auth, plannedTrips }) {
    const repository = new PgAdvertisingRepository(pool);
    return {
      router: createRouter({ auth, service: createService(repository, plannedTrips) }),
      sponsoredTripIds: repository.sponsoredTripIds.bind(repository),
    };
  },
};

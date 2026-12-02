const PgFrequencyRepository = require('./infrastructure/pg-frequency.repository');
const createFrequencyUseCase = require('./application/create-frequency.use-case');
const getFrequencyUseCase = require('./application/get-frequency.use-case');
const listFrequenciesUseCase = require('./application/list-frequencies.use-case');
const changeFrequencyStatusUseCase = require('./application/change-frequency-status.use-case');
const findActiveByRouteUseCase = require('./application/find-active-by-route.use-case');
const createRouter = require('./interfaces/frequency-router');
const createFrequencyQueries = require('./application/create-frequency-queries');

function createFrequenciesModule({ pool, auth, commitmentQueries, busGroupQueries }) {
  const repository = new PgFrequencyRepository(pool, { commitmentQueries });
  const findActiveByRoute = findActiveByRouteUseCase({ repository });
  const frequencyQueries = createFrequencyQueries({ repository });
  return {
    router: createRouter({
      createFrequencyUseCase: createFrequencyUseCase({ repository, busGroupQueries }),
      getFrequencyUseCase: getFrequencyUseCase({ repository }),
      listFrequenciesUseCase: listFrequenciesUseCase({ repository }),
      changeFrequencyStatusUseCase: changeFrequencyStatusUseCase({ repository }),
      configureSchedule: require('./application/configure-frequency-schedule')({ repository }),
      auth,
    }),
    findActiveByRoute,
    frequencyQueries: Object.freeze({
      ...frequencyQueries,
      forTransaction(executor) {
        const scopedRepository = new PgFrequencyRepository(executor);
        const scopedQueries = createFrequencyQueries({ repository: scopedRepository });
        return Object.freeze({
          ...scopedQueries,
          async findWithStops(id, cooperativeId) {
            await scopedRepository.lockForRead(id, cooperativeId);
            return scopedQueries.findWithStops(id, cooperativeId);
          },
        });
      },
    }),
  };
}

module.exports = { createFrequenciesModule };

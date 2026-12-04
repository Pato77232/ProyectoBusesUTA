const registerCooperative = require('./application/register-cooperative.use-case');
const listCooperatives = require('./application/list-cooperatives.use-case');
const getCooperative = require('./application/get-cooperative.use-case');
const updateCooperative = require('./application/update-cooperative.use-case');
const setCooperativeStatus = require('./application/set-cooperative-status.use-case');
const listCooperativesForExport = require('./application/list-cooperatives-for-export.use-case');
const profileUseCases = require('./application/cooperative-profile.use-cases');
const PgCooperativeRepository = require('./infrastructure/pg-cooperative.repository');
const PgCooperativeProfileRepository = require('./infrastructure/pg-cooperative-profile.repository');
const createRouter = require('./interfaces/cooperative-router');
const createProfileRouter = require('./interfaces/cooperative-profile-router');
const express = require('express');

// CRF-000060: /me (perfil de la cooperativa de la sesión) se resuelve antes que el catálogo global.
function createProfileRoutes({ pool, auth }) {
  const repository = new PgCooperativeProfileRepository(pool);
  return createProfileRouter({
    getOwnProfile: profileUseCases.getOwnProfile({ repository }),
    updateOwnProfile: profileUseCases.updateOwnProfile({ repository }),
    setOwnLogo: profileUseCases.setOwnLogo({ repository }),
    getOwnLogo: profileUseCases.getOwnLogo({ repository }),
    getOwnPreviousLogo: profileUseCases.getOwnPreviousLogo({ repository }),
    restoreOwnLogo: profileUseCases.restoreOwnLogo({ repository }),
    auth,
  });
}

function createTenantsModule({ pool, auth, initializeSeatTypes }) {
  if (!auth?.cooperativeAdminAccounts)
    throw new Error('Tenants requiere cooperativeAdminAccounts de la API pública de auth.');
  const repository = new PgCooperativeRepository(pool, { initializeSeatTypes });
  const router = express.Router();
  router.use('/me', createProfileRoutes({ pool, auth }));
  router.use(
    createRouter({
      registerCooperative: registerCooperative({
        repository,
        adminAccounts: auth.cooperativeAdminAccounts,
      }),
      listCooperatives: listCooperatives({ repository }),
      getCooperative: getCooperative({ repository }),
      updateCooperative: updateCooperative({ repository }),
      setCooperativeStatus: setCooperativeStatus({ repository }),
      listCooperativesForExport: listCooperativesForExport({ repository }),
      auth,
    }),
  );
  return { router };
}
module.exports = {
  createTenantsModule,
  createPublicCooperativeQueries: require('./infrastructure/public-cooperative-queries'),
};

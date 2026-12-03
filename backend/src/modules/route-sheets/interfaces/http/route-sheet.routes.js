const express = require('express');
const createRouteSheetController = require('./route-sheet.controller');
const configureTariffController = require('./configure-route-sheet-tariff.controller');
const createProgrammingController = require('./route-sheet-programming.controller');
const prepareRenewalController = require('./prepare-renewal.controller');
const getEditorController = require('./get-route-sheet-editor.controller');
const replaceRouteSheetBusController = require('./replace-route-sheet-bus.controller');
const createTripDriverController = require('./trip-driver.controller');

// CRF-000030: asignación de choferes (administrador) y operación del viaje (chofer).
function mountTripDriverRoutes(router, auth, { manageTripDrivers, operateDriverTrips }) {
  const trips = createTripDriverController({ manageTripDrivers, operateDriverTrips });
  const admin = auth.authorize('COOPERATIVE_ADMIN');
  const driver = auth.authorize('DRIVER');
  router.get('/driver/trips', driver, trips.listOwnTrips);
  router.post('/driver/trips/:tripId/start', driver, auth.csrfProtection, trips.start);
  router.post('/driver/trips/:tripId/finish', driver, auth.csrfProtection, trips.finish);
  router.get('/:id/drivers', admin, trips.listAssignments);
  router.put('/:id/trips/:tripId/driver', admin, auth.csrfProtection, trips.assign);
  router.delete('/:id/trips/:tripId/driver', admin, auth.csrfProtection, trips.unassign);
}

function createRouter({ auth, ...useCases }) {
  const router = express.Router();
  const controller = createRouteSheetController(useCases);
  const programming = createProgrammingController({
    saveProgramming: useCases.saveProgrammingUseCase,
    getProgramming: useCases.getProgrammingUseCase,
    assertLegacyOperation: useCases.assertLegacyProgrammingOperation,
  });

  router.use(auth.authenticate);
  if (useCases.manageTripDrivers) mountTripDriverRoutes(router, auth, useCases);
  router.get(
    '/:id/editor',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    getEditorController(useCases.getEditorUseCase),
  );
  router.post(
    '/:id/renewals',
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    prepareRenewalController(useCases.prepareRenewalUseCase),
  );
  router.put(
    '/:id/programming',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.save,
  );
  if (useCases.getVersionsUseCase) {
    const versions = createProgrammingController({ getProgramming: useCases.getVersionsUseCase });
    router.get('/:id/versions', auth.authorize('COOPERATIVE_ADMIN', 'CLERK'), versions.get);
  }
  router.get('/:id/programming', auth.authorize('COOPERATIVE_ADMIN', 'CLERK'), programming.get);
  router.put(
    '/:id/tariff',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    configureTariffController(useCases.configureTariffUseCase),
  );

  router.post(
    '/',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    controller.create,
  );
  router.get('/', auth.authorize('COOPERATIVE_ADMIN', 'CLERK'), controller.list);
  router.get(
    '/by-date-group',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    controller.getByDateGroup,
  );
  router.get(
    '/purchase-window',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    controller.getPurchaseWindow,
  );

  router.post(
    '/:id/assignments',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.guardLegacy,
    controller.addAssignment,
  );
  router.delete(
    '/:id/assignments/:assignmentId',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.guardLegacy,
    controller.removeAssignment,
  );
  router.post(
    '/:id/rest-days',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.guardLegacy,
    controller.addRestDay,
  );
  router.delete(
    '/:id/rest-days/:restDayId',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.guardLegacy,
    controller.removeRestDay,
  );

  if (useCases.replaceBusUseCase)
    router.post(
      '/:id/bus-replacements',
      auth.authorize('COOPERATIVE_ADMIN'),
      auth.csrfProtection,
      replaceRouteSheetBusController(useCases.replaceBusUseCase),
    );
  router.post(
    '/:id/publish',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    controller.publish,
  );
  router.post(
    '/:id/generate-cycles',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    auth.csrfProtection,
    programming.guardLegacy,
    controller.generateCycles,
  );
  router.get(
    '/:id/modification-logs',
    auth.authorize('COOPERATIVE_ADMIN', 'CLERK'),
    controller.getLogs,
  );

  return router;
}

module.exports = createRouter;

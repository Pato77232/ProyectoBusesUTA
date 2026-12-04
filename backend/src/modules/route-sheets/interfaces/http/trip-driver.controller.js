// CRF-000030: traduce HTTP a los casos de uso del chofer; cooperativa y usuario salen de la sesión.
const handle = (action) => async (req, res, next) => {
  try {
    await action(req, res);
  } catch (error) {
    next(error);
  }
};

function createTripDriverController({ manageTripDrivers, operateDriverTrips }) {
  const cooperativeId = (req) => req.auth.user.cooperative_id;
  const driver = (req) => ({
    tripId: req.params.tripId,
    cooperativeId: cooperativeId(req),
    driverId: req.auth.user.id,
  });

  return {
    listAssignments: handle(async (req, res) => {
      res.json(
        await manageTripDrivers.list({
          routeSheetId: req.params.id,
          cooperativeId: cooperativeId(req),
        }),
      );
    }),
    assign: handle(async (req, res) => {
      const trip = await manageTripDrivers.assign({
        tripId: req.params.tripId,
        cooperativeId: cooperativeId(req),
        assignedBy: req.auth.user.id,
        body: req.body,
      });
      res.json({ trip });
    }),
    unassign: handle(async (req, res) => {
      await manageTripDrivers.unassign({
        tripId: req.params.tripId,
        cooperativeId: cooperativeId(req),
      });
      res.status(204).end();
    }),
    listOwnTrips: handle(async (req, res) => {
      res.json({
        trips: await operateDriverTrips.list({
          cooperativeId: cooperativeId(req),
          driverId: req.auth.user.id,
        }),
      });
    }),
    start: handle(async (req, res) => {
      res.json({ trip: await operateDriverTrips.start(driver(req)) });
    }),
    finish: handle(async (req, res) => {
      res.json({ trip: await operateDriverTrips.finish(driver(req)) });
    }),
  };
}

module.exports = createTripDriverController;

// CRF-000049: traduce HTTP al caso de uso; la cooperativa y el autor salen de la sesión.
function replaceRouteSheetBusController(replaceBus) {
  return async (req, res, next) => {
    try {
      const replacement = await replaceBus({
        routeSheetId: req.params.id,
        cooperativeId: req.auth.user.cooperative_id,
        modifiedBy: req.auth.user.id,
        body: req.body,
      });
      res.status(201).json({ replacement });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = replaceRouteSheetBusController;

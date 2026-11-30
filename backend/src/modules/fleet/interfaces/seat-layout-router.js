const express = require('express');

function createSeatLayoutRouter({ auth, listSeatLayouts, management }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  router.get('/', auth.authenticate, auth.authorize('COOPERATIVE_ADMIN'), async (req, res) => {
    res.json({ seatLayouts: await listSeatLayouts(req.auth.user) });
  });
  if (management) {
    router.get('/:id', auth.authenticate, auth.authorize('COOPERATIVE_ADMIN'), async (req, res) => {
      res.json({ seatLayout: await management.get(req.params.id, req.auth.user) });
    });
    router.post(
      '/',
      auth.authenticate,
      auth.authorize('COOPERATIVE_ADMIN'),
      auth.csrfProtection,
      async (req, res) => {
        res.status(201).json({ seatLayout: await management.create(req.body, req.auth.user) });
      },
    );
    router.put(
      '/:id',
      auth.authenticate,
      auth.authorize('COOPERATIVE_ADMIN'),
      auth.csrfProtection,
      async (req, res) => {
        res.json({ seatLayout: await management.update(req.params.id, req.body, req.auth.user) });
      },
    );
  }
  return router;
}

module.exports = createSeatLayoutRouter;

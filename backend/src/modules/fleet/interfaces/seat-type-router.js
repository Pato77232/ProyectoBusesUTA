const express = require('express');
function createSeatTypeRouter({ auth, management }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  router.use(auth.authenticate, auth.authorize('COOPERATIVE_ADMIN'));
  router.get('/', async (req, res) =>
    res.json({ seatTypes: await management.list(req.query, req.auth.user) }),
  );
  router.post('/', auth.csrfProtection, async (req, res) =>
    res.status(201).json({ seatType: await management.create(req.body, req.auth.user) }),
  );
  router.patch('/:id', auth.csrfProtection, async (req, res) =>
    res.json({ seatType: await management.update(req.params.id, req.body, req.auth.user) }),
  );
  router.patch('/:id/status', auth.csrfProtection, async (req, res) =>
    res.json({ seatType: await management.setStatus(req.params.id, req.body, req.auth.user) }),
  );
  return router;
}
module.exports = createSeatTypeRouter;

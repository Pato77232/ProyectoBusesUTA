const express = require('express');
module.exports = function createBusCatalogRouter({ auth, management }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  router.use(auth.authenticate, express.json({ limit: '4kb' }));
  router.get('/:kind', auth.authorize('SYSTEM_ADMIN', 'COOPERATIVE_ADMIN'), async (req, res) =>
    res.json({ entries: await management.list(req.params.kind, req.query, req.auth.user) }),
  );
  router.post('/:kind', auth.authorize('SYSTEM_ADMIN'), auth.csrfProtection, async (req, res) =>
    res
      .status(201)
      .json({ entry: await management.create(req.params.kind, req.body, req.auth.user) }),
  );
  router.patch(
    '/:kind/:id',
    auth.authorize('SYSTEM_ADMIN'),
    auth.csrfProtection,
    async (req, res) =>
      res.json({
        entry: await management.update(req.params.kind, req.params.id, req.body, req.auth.user),
      }),
  );
  return router;
};

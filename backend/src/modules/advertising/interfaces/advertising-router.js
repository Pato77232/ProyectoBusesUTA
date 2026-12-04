const express = require('express');
module.exports = ({ auth, service }) => {
  const router = express.Router();
  router.use(auth.authenticate, (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/contracts/:cooperativeId', auth.authorize('SYSTEM_ADMIN'), async (req, res) => {
    res.json(await service.getContract(req.params.cooperativeId, req.auth.user));
  });
  router.put(
    '/contracts/:cooperativeId',
    auth.authorize('SYSTEM_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      res.json(await service.setContract(req.params.cooperativeId, req.body, req.auth.user));
    },
  );
  router.get('/me', auth.authorize('COOPERATIVE_ADMIN'), async (req, res) => {
    res.json(await service.list(req.auth.user));
  });
  router.get('/me/options', auth.authorize('COOPERATIVE_ADMIN'), async (req, res) => {
    res.json(await service.options(req.auth.user));
  });
  router.post(
    '/me/routes',
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      res.status(201).json(await service.activate(req.body, req.auth.user));
    },
  );
  router.delete(
    '/me/routes/:id',
    auth.authorize('COOPERATIVE_ADMIN'),
    auth.csrfProtection,
    async (req, res) => {
      res.json(await service.deactivate(req.params.id, req.auth.user));
    },
  );
  return router;
};

const express = require('express');
const { cookieOptions } = require('./cookies');
const validateCredentials = require('./credentials');
const { validateNewAccount, validateRegistration } = validateCredentials;
const authErrors = require('./auth-errors');
const AuthError = require('../domain/auth-error');
const { z } = require('zod');
const resetRequest = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).strict();
const RESET_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const resetConfirmation = z
  .object({
    token: z.string(),
    password: z.string().refine((value) => [...value].length >= 15 && [...value].length <= 128),
  })
  .strict();
function createRouter({
  login,
  csrf,
  authenticate,
  authorize,
  logout,
  register,
  createClerk,
  createDriver,
  requestPasswordReset,
  confirmPasswordReset,
  customerProfiles,
}) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/csrf', csrf.issue);
  router.post('/login', csrf.protect, validateCredentials, async (req, res) => {
    const result = await login({ ...req.credentials, ip: req.ip });
    res.cookie('access_token', result.token, { ...cookieOptions(req), expires: result.expiresAt });
    res.status(200).end();
  });
  router.get('/me', authenticate, (req, res) => res.json({ user: req.auth.user }));
  router.post('/logout', authenticate, csrf.protect, async (req, res) => {
    await logout(req.auth);
    res.clearCookie('access_token', cookieOptions(req));
    res.status(204).end();
  });
  router.post('/register', csrf.protect, validateRegistration, async (req, res) => {
    await register({ ...req.credentials, profile: req.profile });
    res.status(201).end();
  });
  // CRF-000023: perfil del cliente (datos fundamentales y facturación).
  router.get('/profile', authenticate, authorize('CUSTOMER'), async (req, res) => {
    res.json(await customerProfiles.read(req.auth.user));
  });
  router.put('/profile', authenticate, authorize('CUSTOMER'), csrf.protect, async (req, res) => {
    res.json(await customerProfiles.save(req.auth.user, req.body));
  });
  router.post('/password-reset', csrf.protect, async (req, res) => {
    const parsed = resetRequest.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'Correo inválido.' } });
    await requestPasswordReset({ email: parsed.data.email, ip: req.ip });
    res.status(202).json({ message: 'Si la cuenta existe, enviaremos un enlace.' });
  });
  router.post('/password-reset/confirm', csrf.protect, async (req, res) => {
    if (typeof req.body?.token !== 'string' || !RESET_TOKEN.test(req.body.token))
      throw new AuthError('INVALID_RESET_TOKEN');
    const parsed = resetConfirmation.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Datos de recuperación inválidos.' },
      });
    await confirmPasswordReset(parsed.data);
    res.status(204).end();
  });
  router.post(
    '/clerks',
    authenticate,
    authorize('COOPERATIVE_ADMIN'),
    csrf.protect,
    validateNewAccount,
    async (req, res) => {
      const user = await createClerk({
        ...req.credentials,
        cooperativeId: req.auth.user.cooperative_id,
      });
      res.status(201).json({ user });
    },
  );
  // CRF-000030 T1a: el administrador crea choferes solo de su cooperativa.
  router.post(
    '/drivers',
    authenticate,
    authorize('COOPERATIVE_ADMIN'),
    csrf.protect,
    validateNewAccount,
    async (req, res) => {
      const user = await createDriver({
        ...req.credentials,
        cooperativeId: req.auth.user.cooperative_id,
      });
      res.status(201).json({ user });
    },
  );
  router.use(authErrors);
  return router;
}
module.exports = createRouter;

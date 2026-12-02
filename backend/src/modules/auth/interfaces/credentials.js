const { z } = require('zod');
const credentials = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().refine((value) => [...value].length >= 15 && [...value].length <= 128),
  })
  .strict();
// VALID-01 (CRF-000011): en las altas se indica el campo inválido y su motivo.
const FIELD_MESSAGES = {
  email: 'Introduce un correo electrónico válido.',
  password: 'La contraseña debe tener entre 15 y 128 caracteres.',
};
function invalidField(issues) {
  const fields = new Set(issues.map((issue) => issue.path[0]));
  if (issues.some((issue) => issue.code === 'unrecognized_keys')) return null;
  return Object.keys(FIELD_MESSAGES).find((field) => fields.has(field)) ?? null;
}
function validator({ reportField }) {
  return function validateCredentials(req, res, next) {
    const parsed = credentials.safeParse(req.body);
    if (parsed.success) {
      req.credentials = parsed.data;
      return next();
    }
    const field = reportField ? invalidField(parsed.error.issues) : null;
    const error = field
      ? { code: 'VALIDATION_ERROR', message: FIELD_MESSAGES[field], field }
      : { code: 'VALIDATION_ERROR', message: 'Datos de acceso inválidos.' };
    res.status(400).json({ error });
  };
}
// El inicio de sesión conserva la respuesta genérica.
const validateCredentials = validator({ reportField: false });
const validateNewAccount = validator({ reportField: true });
// CRF-000023: el registro de clientes admite además los datos fundamentales del perfil,
// todos o ninguno; su contenido lo valida el dominio del perfil.
const PROFILE_FIELDS = ['fullName', 'identificationNumber', 'birthDate'];
function validateRegistration(req, res, next) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { fullName, identificationNumber, birthDate, ...access } = body;
  const sent = PROFILE_FIELDS.filter((field) => body[field] !== undefined);
  validateNewAccount({ ...req, body: access }, res, () => {
    req.credentials = credentials.parse(access);
    if (sent.length && sent.length !== PROFILE_FIELDS.length) {
      const field = PROFILE_FIELDS.find((name) => body[name] === undefined);
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Completa este dato.', field },
      });
    }
    req.profile = sent.length ? { fullName, identificationNumber, birthDate } : null;
    next();
  });
}
module.exports = validateCredentials;
module.exports.validateNewAccount = validateNewAccount;
module.exports.validateRegistration = validateRegistration;

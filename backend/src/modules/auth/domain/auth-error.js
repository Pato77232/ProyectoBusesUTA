class AuthError extends Error {
  /** `field` (VALID-01) es el campo inválido, cuando el error corresponde a uno solo. */
  constructor(code, field) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
    if (field) this.field = field;
  }
}
module.exports = AuthError;

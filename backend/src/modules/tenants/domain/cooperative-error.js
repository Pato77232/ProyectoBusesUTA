class CooperativeError extends Error {
  /** `field` (VALID-01) es la ruta del campo inválido en el cuerpo, si el error es de un campo. */
  constructor(code, field) {
    super(code);
    this.name = 'CooperativeError';
    this.code = code;
    if (field) this.field = field;
  }
}
module.exports = CooperativeError;

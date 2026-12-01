class BookingValidationError extends Error {
  /** `field` (VALID-01) es la ruta del campo inválido en el cuerpo, si el error es de un campo. */
  constructor(field) {
    super('Los datos de la reserva no son válidos.');
    this.name = 'BookingValidationError';
    this.code = 'BOOKING_VALIDATION_ERROR';
    if (field) this.field = field;
  }
}

module.exports = { BookingValidationError };

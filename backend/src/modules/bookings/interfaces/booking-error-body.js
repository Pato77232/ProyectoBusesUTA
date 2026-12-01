// VALID-01 (CRF-000011): cuerpo de error con el campo del pasajero y un mensaje para ese campo.
const FIELD_PATTERN = /^passengers\.(\d+)\.(.+)$/;
const FIELD_MESSAGES = Object.freeze({
  fullName: 'Escribe el nombre completo del pasajero.',
  identificationNumber: 'La cédula no es válida: revisa los 10 dígitos.',
  birthDate: 'La fecha de nacimiento no existe o es posterior a la fecha del viaje.',
  'contact.email': 'Escribe un correo de entrega válido.',
  'contact.guardian': 'Un pasajero adulto no lleva responsable; deja esos campos vacíos.',
  'contact.guardian.fullName':
    'Un menor de edad al viajar necesita el nombre de un responsable adulto.',
  'contact.guardian.birthDate': 'El responsable debe ser mayor de edad en la fecha del viaje.',
});

function bookingErrorBody(error) {
  const match = FIELD_PATTERN.exec(error.field ?? '');
  const message = match ? FIELD_MESSAGES[match[2]] : undefined;
  return message
    ? { code: error.code, message, field: error.field }
    : { code: error.code, message: error.message };
}

module.exports = { bookingErrorBody };

const { BookingValidationError } = require('./booking-error');
const { ageOnDate } = require('./passenger-quote');
const { asField, withManifestPassenger } = require('./passenger-fields');
// VALID-01 (CRF-000011): cada error indica el campo de contacto que falla.
function invalid(field) {
  throw new BookingValidationError(field);
}
function contact(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !['email', 'guardian'].includes(key))
  )
    invalid();
  if (typeof input.email !== 'string') invalid('contact.email');
  const email = input.email.trim();
  if (
    email.length > 254 ||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
    /[\u0000-\u001f\u007f]/.test(email)
  )
    invalid('contact.email');
  let guardian;
  if (input.guardian !== undefined) {
    const value = input.guardian;
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).length !== 2
    )
      invalid('contact.guardian');
    if (
      typeof value.fullName !== 'string' ||
      !value.fullName.trim() ||
      value.fullName.length > 200 ||
      /[\u0000-\u001f\u007f]/.test(value.fullName)
    )
      invalid('contact.guardian.fullName');
    if (typeof value.birthDate !== 'string') invalid('contact.guardian.birthDate');
    asField('contact.guardian.birthDate', () => ageOnDate(value.birthDate, value.birthDate));
    guardian = Object.freeze({ fullName: value.fullName.trim(), birthDate: value.birthDate });
  }
  return Object.freeze({ email, ...(guardian ? { guardian } : {}) });
}
// Orden del flujo: un menor al viajar exige un responsable adulto y un adulto no lo lleva.
function validatePassengerContact(passenger, departureDate) {
  if (passenger.contact === undefined) return;
  withManifestPassenger(passenger, () => {
    const value = contact(passenger.contact);
    const minor = asField('birthDate', () => ageOnDate(passenger.birthDate, departureDate)) < 18;
    if (minor && !value.guardian) invalid('contact.guardian.fullName');
    if (minor && ageOnDate(value.guardian.birthDate, departureDate) < 18)
      invalid('contact.guardian.birthDate');
    if (!minor && value.guardian) invalid('contact.guardian');
  });
}
module.exports = { contact, validatePassengerContact };

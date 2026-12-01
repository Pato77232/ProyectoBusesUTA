const REGISTRATION_PLATE = /^[A-Za-z]{3}-[0-9]{4}$/;
export const BUS_PLATE_MESSAGE = 'Usa tres letras, guion y cuatro dígitos, por ejemplo ABC-1234.';

export function isBusPlate(plate) {
  return typeof plate === 'string' && REGISTRATION_PLATE.test(plate.trim());
}

// VALID-01 (CRF-000011): campos de pasajero; el servidor indica `passengers.N.campo` y la
// pantalla muestra el mensaje bajo el campo correspondiente del pasajero N.
const SERVER_TO_FORM = Object.freeze({
  fullName: "fullName",
  identificationNumber: "identificationNumber",
  birthDate: "birthDate",
  "contact.email": "deliveryEmail",
  "contact.guardian": "guardianFullName",
  "contact.guardian.fullName": "guardianFullName",
  "contact.guardian.birthDate": "guardianBirthDate",
});
const SERVER_FIELD = /^passengers\.(\d{1,3})\.(.+)$/u;
export const DATE_FIELDS = Object.freeze(["birthDate", "guardianBirthDate"]);

/** Id del campo de la pantalla para un `field` del servidor, o null si no corresponde. */
export function passengerInputId(serverField) {
  const match = SERVER_FIELD.exec(
    typeof serverField === "string" ? serverField : "",
  );
  const field = match && SERVER_TO_FORM[match[2]];
  return field ? `passenger-${Number(match[1])}-${field}` : null;
}

/** Fecha local de hoy en AAAA-MM-DD, límite superior de las fechas de nacimiento. */
export function todayIso(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Problema de una fecha de nacimiento, o null si es válida para enviarla. */
export function birthDateProblem(value, today) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return "Usa una fecha válida.";
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return "Esa fecha no existe.";
  if (value > today)
    return "La fecha de nacimiento no puede ser posterior a hoy.";
  return null;
}

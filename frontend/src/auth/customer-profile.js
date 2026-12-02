// CRF-000023 (C-23): perfil del cliente en la interfaz. Mismas reglas que el servidor
// (spec §4); solo evitan envíos condenados a fallar, el servidor decide.
import { cedulaProblem } from "../bookings/cedula.js";
import {
  isValidEcuadorianRuc,
  isValidEmail,
  normalizeEcuadorianPhone,
} from "../forms/field-rules.js";
import { safeReservationReturn } from "./registration-navigation.js";

export const PROFILE_PATH = "/api/v1/auth/profile";
export const PROFILE_PAGE = "/pages/mi-perfil.html";
export const ACCOUNT_PAGE = "/pages/mi-cuenta.html";
export const ADULT_AGE = 18;
export const BILLING_FIELDS = Object.freeze([
  "identification",
  "name",
  "address",
  "phone",
  "email",
]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/u;

/** Fecha local de hoy en AAAA-MM-DD. */
export function localToday(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Última fecha de nacimiento que cumple 18 años en `today` (AAAA-MM-DD). */
export function latestAdultBirthDate(today) {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year - ADULT_AGE, month - 1, day));
  // Si el día no existe (29 de febrero), el último válido es el día anterior.
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

function textProblem(value, max, message) {
  const text = typeof value === "string" ? value.trim() : "";
  return !text || [...text].length > max || CONTROL_CHARACTERS.test(text)
    ? message
    : null;
}

/** Problemas de los datos fundamentales, por campo; vacío si son válidos. */
export function essentialsProblems(values, today = localToday()) {
  const problems = {};
  const name = textProblem(
    values.fullName,
    120,
    "Escribe tu nombre completo (máximo 120 caracteres).",
  );
  if (name || !/\p{L}/u.test(values.fullName))
    problems.fullName =
      name ?? "Escribe tu nombre completo (máximo 120 caracteres).";
  const cedula = cedulaProblem(values.identificationNumber);
  if (cedula) problems.identificationNumber = cedula;
  const birth = values.birthDate;
  const date = /^\d{4}-\d{2}-\d{2}$/u.test(birth ?? "")
    ? new Date(`${birth}T00:00:00Z`)
    : null;
  if (
    !date ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== birth
  )
    problems.birthDate = "Usa una fecha de nacimiento válida.";
  else if (birth > latestAdultBirthDate(today))
    problems.birthDate = "Debes tener 18 años o más para crear una cuenta.";
  return problems;
}

/** Problemas de la facturación: completa o vacía (spec §4). */
export function billingProblems(billing) {
  const filled = BILLING_FIELDS.filter((field) => billing[field]?.trim());
  if (!filled.length) return {};
  const problems = {};
  for (const field of BILLING_FIELDS)
    if (!billing[field]?.trim())
      problems[field] =
        "Completa este dato o deja vacíos todos los de facturación.";
  if (Object.keys(problems).length) return problems;
  const id = billing.identification.trim();
  if (cedulaProblem(id) && !isValidEcuadorianRuc(id))
    problems.identification =
      "Usa una cédula de 10 dígitos o un RUC de 13 dígitos válidos.";
  const name = textProblem(
    billing.name,
    150,
    "Escribe el nombre o la razón social (máximo 150 caracteres).",
  );
  if (name) problems.name = name;
  const address = textProblem(
    billing.address,
    200,
    "Escribe la dirección (máximo 200 caracteres).",
  );
  if (address) problems.address = address;
  if (!normalizeEcuadorianPhone(billing.phone))
    problems.phone = "Usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.";
  if (!isValidEmail(billing.email.trim()))
    problems.email = "Introduce un correo electrónico válido.";
  return problems;
}

/** Destino interno al que se vuelve tras completar el perfil, o Mi cuenta. */
export function safeProfileReturn(value) {
  if (value === ACCOUNT_PAGE) return value;
  return safeReservationReturn(value) ?? ACCOUNT_PAGE;
}

export function readProfileReturn(search) {
  const params = new URLSearchParams(search);
  return params.getAll("next").length === 1
    ? safeProfileReturn(params.get("next"))
    : ACCOUNT_PAGE;
}

/** Ruta de Mi perfil que vuelve a `next` y, si se indica, abre un paso. */
export function profilePagePath({ next, required = false, billing = false }) {
  const query = new URLSearchParams();
  if (required) query.set("completar", "1");
  if (billing) query.set("paso", "facturacion");
  query.set("next", safeProfileReturn(next));
  return PROFILE_PAGE + "?" + query;
}

/**
 * D4: comprueba el perfil de un cliente. Si falta, lleva a completarlo y devuelve null;
 * si está completo, devuelve `{ email, profile }`.
 */
export async function requireCompleteProfile({ client, location, next }) {
  const result = await client.request(PROFILE_PATH);
  if (result?.complete === true && result.profile) return result;
  location.assign(profilePagePath({ next, required: true }));
  return null;
}

/** Datos del pasajero de un asiento con los de la cuenta (criterio 2). */
export function passengerFromProfile(draft, { email, profile }) {
  return {
    ...draft,
    fullName: profile.fullName,
    identificationNumber: profile.identificationNumber,
    birthDate: profile.birthDate,
    deliveryEmail: email,
    guardianFullName: "",
    guardianBirthDate: "",
  };
}

/** Asiento que ya usa la cédula (otro que `seatId`), o null. */
export function seatWithIdentification(drafts, identification, seatId) {
  for (const [id, draft] of drafts)
    if (id !== seatId && draft.identificationNumber?.trim() === identification)
      return id;
  return null;
}

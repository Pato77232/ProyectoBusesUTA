// CRF-000023 (C-23): pantalla Mi perfil.
import { createApiClient } from "../api/api-client.js";
import { clearFieldErrors, showFieldError } from "../forms/field-errors.js";
import {
  BILLING_FIELDS,
  latestAdultBirthDate,
  localToday,
  readProfileReturn,
} from "./customer-profile.js";
import { createProfileController } from "./profile-controller.js";

const element = (id) => document.getElementById(id);
const location = document.defaultView.location;
const params = new URLSearchParams(location.search);
const next = readProfileReturn(location.search);
const required = params.get("completar") === "1";
const billingStep = params.get("paso") === "facturacion";
const form = element("profile-form");
const today = localToday();
const inputId = (field) =>
  field.startsWith("billing.")
    ? "profile-billing-" + field.slice("billing.".length)
    : "profile-" + field;

element("profile-birthDate").max = latestAdultBirthDate(today);

function status(message, tone = "info", focus = false) {
  const target = element("profile-status");
  target.textContent = message;
  target.dataset.tone = tone;
  if (focus) target.focus();
}

function fill({ email, profile, locked }) {
  element("profile-email").textContent = email ? "Cuenta: " + email : "";
  for (const field of ["fullName", "identificationNumber", "birthDate"])
    element("profile-" + field).value = profile?.[field] ?? "";
  for (const field of BILLING_FIELDS)
    element("profile-billing-" + field).value = profile?.billing?.[field] ?? "";
  // D2: la cédula se fija la primera vez.
  element("profile-identificationNumber").readOnly = locked;
}

const view = {
  loading: (message) => status(message),
  signedOut(message) {
    status(message, "error");
    element("profile-login").href =
      "/pages/login.html?" +
      new URLSearchParams({ next: "/pages/mi-cuenta.html" });
    element("profile-login").hidden = false;
  },
  failed: (message, keepForm = false) => {
    status(message, "error", true);
    if (!keepForm) form.hidden = true;
  },
  show(data) {
    fill(data);
    form.hidden = false;
    const continueLink = element("profile-continue");
    continueLink.href = next;
    continueLink.hidden = data.required;
    continueLink.textContent = billingStep ? "Omitir por ahora" : "Volver";
    if (data.required)
      status(
        "Completa tus datos personales para seguir. Los usaremos para completar los datos del pasajero.",
        "warning",
      );
    else if (billingStep) {
      status(
        "Tu cuenta está lista. Si quieres, agrega tus datos de facturación para tus próximas compras.",
        "success",
      );
      element("profile-billing-identification").focus();
    } else status("Revisa o actualiza tus datos.");
  },
  invalid(problems) {
    clearFieldErrors(form);
    for (const [field, message] of problems)
      showFieldError(element(inputId(field)), message);
    status("Revisa los datos marcados.", "error");
    element(inputId(problems[0][0]))?.focus();
  },
  saving(message) {
    clearFieldErrors(form);
    status(message);
  },
  saved(message, data) {
    fill(data);
    status(message, "success", true);
    element("profile-continue").hidden = false;
    element("profile-continue").textContent = "Continuar";
  },
};

const controller = createProfileController({
  client: createApiClient(),
  view,
  navigate: (path) => location.assign(path),
  next,
  required,
  today,
});

element("profile-billing-copy").addEventListener("click", () => {
  element("profile-billing-identification").value = element(
    "profile-identificationNumber",
  ).value.trim();
  element("profile-billing-name").value =
    element("profile-fullName").value.trim();
  element("profile-billing-address").focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  controller.save({
    fullName: element("profile-fullName").value,
    identificationNumber: element("profile-identificationNumber").value,
    birthDate: element("profile-birthDate").value,
    billing: Object.fromEntries(
      BILLING_FIELDS.map((field) => [
        field,
        element("profile-billing-" + field).value,
      ]),
    ),
  });
});

controller.start();

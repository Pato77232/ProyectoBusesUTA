import { createApiClient } from "../api/api-client.js";
import { clearFieldErrors, showFieldError } from "../forms/field-errors.js";
import { createAccountController } from "./account-controller.js";
import { createCooperativesController } from "./cooperatives-controller.js";
import { canExportCooperatives } from "./admin-core.js";

const mode = document.body.dataset.adminMode;
const form = document.querySelector("#admin-form");
const fields = form.querySelector("fieldset");
const status = document.querySelector("#admin-status");
const context = document.querySelector("#admin-context");
const list = document.querySelector("#admin-list");
const result = document.querySelector("#admin-result");
const login = document.querySelector("#admin-login");
const refresh = document.querySelector("#admin-refresh");
const exportLink = document.querySelector("#admin-export");
let denied = false;

function notice(message) {
  status.textContent = message;
  status.focus();
}

function deny(message) {
  denied = true;
  form.hidden = true;
  fields.disabled = true;
  login.hidden = false;
  if (exportLink) exportLink.hidden = true;
  notice(message);
}

function showAccess(user) {
  context.textContent =
    mode === "clerks"
      ? `Sesión: ${user.email} · Cooperativa: ${user.cooperative_id}`
      : `Sesión: ${user.email}`;
  form.hidden = false;
  login.hidden = true;
  if (exportLink) exportLink.hidden = !canExportCooperatives(mode, user);
}

function setBusy(busy) {
  fields.disabled = denied || busy;
  document.querySelector("main").setAttribute("aria-busy", String(busy));
}

// VALID-01: el mensaje queda junto al campo; el aviso general también lo anuncia.
function invalid(field, message) {
  notice(message);
  const input = form.elements.namedItem(field);
  showFieldError(input, message);
  input?.focus();
}

function clearSecrets() {
  for (const name of ["password", "confirmation"]) {
    const input = form.elements.namedItem(name);
    if (input) input.value = "";
  }
}

function lockUncertain() {
  fields.disabled = true;
  if (refresh) refresh.hidden = mode !== "cooperatives";
}

function showCooperatives(cooperatives, selectedId = null) {
  if (mode === "administrator") {
    const select = form.elements.namedItem("cooperative");
    select.replaceChildren();
    const prompt = document.createElement("option");
    prompt.value = "";
    prompt.textContent = "Selecciona una cooperativa";
    select.append(prompt);
    for (const cooperative of cooperatives) {
      const option = document.createElement("option");
      option.value = cooperative.id;
      option.textContent = `${cooperative.name} · RUC ${cooperative.ruc}`;
      select.append(option);
    }
    select.value = selectedId || "";
    return;
  }
  list.replaceChildren();
  for (const cooperative of cooperatives) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = `/pages/administrador-cooperativa.html?cooperativeId=${encodeURIComponent(cooperative.id)}`;
    link.textContent = `${cooperative.name} · RUC ${cooperative.ruc}`;
    item.append(link);
    list.append(item);
  }
  refresh.hidden = false;
}

const value = (name) => form.elements.namedItem(name)?.value || "";

function cooperativeValues() {
  return {
    name: value("name"),
    ruc: value("ruc"),
    email: value("email"),
    phone: value("phone"),
    address: value("address"),
    adminEmail: value("adminEmail"),
    password: value("password"),
    confirmation: value("confirmation"),
  };
}

// TENANTS-02: alta en dos pasos; solo el paso visible se puede editar.
let currentStep = 1;
function showStep(step) {
  currentStep = step;
  for (const section of form.querySelectorAll("[data-step]"))
    section.hidden = section.dataset.step !== String(step);
  for (const label of form.querySelectorAll("[data-step-label]")) {
    if (label.dataset.stepLabel === String(step))
      label.setAttribute("aria-current", "step");
    else label.removeAttribute("aria-current");
  }
  const first = form.querySelector(`[data-step="${step}"] input`);
  if (step === 2) first?.focus();
}

function showCreated(cooperative, admin) {
  result.replaceChildren();
  const text = document.createElement("p");
  text.textContent = `${cooperative.name} · RUC ${cooperative.ruc} · ID ${cooperative.id}`;
  const account = document.createElement("p");
  account.textContent = `Administrador principal: ${admin.email}`;
  const link = document.createElement("a");
  link.href = `/pages/administrador-cooperativa.html?cooperativeId=${encodeURIComponent(cooperative.id)}`;
  link.textContent = "Añadir otro administrador";
  result.append(text, account, link);
  result.hidden = false;
  form.reset();
}

function showResult(user) {
  result.textContent = `${user.email} · ${user.role} · Cooperativa ${user.cooperative_id}`;
  result.hidden = false;
  form.elements.namedItem("email").value = "";
}

function clearResult() {
  result.hidden = true;
  result.replaceChildren();
}

const view = {
  notice,
  deny,
  showAccess,
  setBusy,
  invalid,
  clearSecrets,
  lockUncertain,
  showCooperatives,
  showCreated,
  showStep,
  showResult,
  clearResult,
};
const client = createApiClient();
const requested = new URLSearchParams(
  document.defaultView.location.search,
).getAll("cooperativeId");
const controller =
  mode === "cooperatives"
    ? createCooperativesController({ client, view })
    : createAccountController({
        client,
        view,
        kind: mode,
        requestedCooperativeId: requested.length === 1 ? requested[0] : null,
      });

function clearInvalid() {
  clearFieldErrors(form);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearInvalid();
  if (mode === "cooperatives") {
    const values = cooperativeValues();
    // Enter en el paso 1 avanza; solo el paso 2 envía.
    if (currentStep === 1) controller.next(values);
    else controller.submit(values);
  } else {
    controller.submit({
      cooperativeId: value("cooperative"),
      email: value("email"),
      password: value("password"),
      confirmation: value("confirmation"),
    });
  }
});
refresh?.addEventListener("click", () => controller.refresh?.());
document
  .querySelector("#admin-next")
  ?.addEventListener("click", () => {
    clearInvalid();
    controller.next(cooperativeValues());
  });
document
  .querySelector("#admin-back")
  ?.addEventListener("click", () => controller.back());
controller.start();

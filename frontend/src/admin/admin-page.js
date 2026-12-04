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
const cooperativeEditor = document.querySelector("#cooperative-editor");
const exportLink = document.querySelector("#admin-export");
let denied = false;
let cooperativeActions = {};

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
    mode === "clerks" || mode === "drivers"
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

function showCooperatives(cooperatives, selectedId = null, actions = {}) {
  if (mode === "administrator") {
    const select = form.elements.namedItem("cooperative");
    select.replaceChildren();
    const prompt = document.createElement("option");
    prompt.value = "";
    prompt.textContent = "Selecciona una cooperativa";
    select.append(prompt);
    const activeCooperatives = cooperatives.filter(
      (cooperative) => cooperative.status === "ACTIVE",
    );
    for (const cooperative of activeCooperatives) {
      const option = document.createElement("option");
      option.value = cooperative.id;
      option.textContent = `${cooperative.name} · RUC ${cooperative.ruc}`;
      select.append(option);
    }
    select.value = activeCooperatives.some((item) => item.id === selectedId)
      ? selectedId
      : "";
    return;
  }
  cooperativeActions = actions;
  list.replaceChildren();
  for (const cooperative of cooperatives) {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = `${cooperative.name} · RUC ${cooperative.ruc}`;
    const state = document.createElement("span");
    state.className = "cooperative-status";
    state.textContent = cooperative.status === "ACTIVE" ? "Activa" : "Inactiva";
    item.append(name, state);

    const controls = document.createElement("div");
    controls.className = "cooperative-actions";
    if (cooperative.status === "ACTIVE") {
      const link = document.createElement("a");
      link.href = `/pages/administrador-cooperativa.html?cooperativeId=${encodeURIComponent(cooperative.id)}`;
      link.textContent = "Añadir administrador";
      controls.append(link);
    }
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn btn-outline-dark btn-sm";
    edit.dataset.action = "edit";
    edit.dataset.cooperativeId = cooperative.id;
    edit.textContent = "Editar";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "btn btn-outline-dark btn-sm";
    toggle.dataset.action = "status";
    toggle.dataset.cooperativeId = cooperative.id;
    toggle.dataset.status =
      cooperative.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    toggle.textContent =
      cooperative.status === "ACTIVE" ? "Inactivar" : "Reactivar";
    controls.append(edit, toggle);
    item.append(controls);
    list.append(item);
  }
  if (!cooperatives.length) {
    const empty = document.createElement("li");
    empty.textContent = "Todavía no hay cooperativas registradas.";
    list.append(empty);
  }
  refresh.hidden = false;
}

function showCooperativeEditor(cooperative, onSave) {
  cooperativeEditor.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = `Editar ${cooperative.name}`;
  const form = document.createElement("form");
  form.className = "cooperative-editor-form";
  const fields = [
    ["name", "Nombre", "text"],
    ["ruc", "RUC", "text"],
    ["email", "Correo de contacto", "email"],
    ["phone", "Teléfono", "tel"],
    ["address", "Dirección", "text"],
  ];
  for (const [name, labelText, type] of fields) {
    const wrapper = document.createElement("div");
    wrapper.className = "mb-3";
    const label = document.createElement("label");
    label.className = "form-label";
    label.htmlFor = `cooperative-${name}`;
    label.textContent = labelText;
    const input = document.createElement("input");
    input.className = "form-control";
    input.id = label.htmlFor;
    input.name = name;
    input.type = type;
    input.value = cooperative[name] || "";
    input.required = name === "name" || name === "ruc";
    if (name === "ruc") {
      input.inputMode = "numeric";
      input.maxLength = 13;
    }
    wrapper.append(label, input);
    form.append(wrapper);
  }
  const controls = document.createElement("div");
  controls.className = "cooperative-actions";
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "btn btn-dark";
  save.textContent = "Guardar cambios";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "btn btn-outline-dark";
  cancel.textContent = "Cancelar";
  cancel.addEventListener("click", clearCooperativeEditor);
  controls.append(save, cancel);
  form.append(controls);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(
      fields.map(([name]) => [name, form.elements.namedItem(name).value]),
    );
    onSave(values);
  });
  cooperativeEditor.append(heading, form);
  cooperativeEditor.hidden = false;
  heading.tabIndex = -1;
  heading.focus();
}

function clearCooperativeEditor() {
  cooperativeEditor.replaceChildren();
  cooperativeEditor.hidden = true;
}

function confirmStatusChange(cooperative, status) {
  const message =
    status === "INACTIVE"
      ? `¿Inactivar ${cooperative.name}? La cooperativa y todos sus datos se conservarán. Sus viajes dejarán de mostrarse y las cuentas de administradores y oficinistas quedarán bloqueadas hasta reactivarla.`
      : `¿Reactivar ${cooperative.name}? Sus viajes y las cuentas operativas volverán a estar disponibles.`;
  return document.defaultView.confirm(message);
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
  showCooperativeEditor,
  clearCooperativeEditor,
  confirmStatusChange,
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
list?.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "edit")
    cooperativeActions.edit?.(button.dataset.cooperativeId);
  if (button.dataset.action === "status")
    cooperativeActions.setStatus?.(
      button.dataset.cooperativeId,
      button.dataset.status,
    );
});
document.querySelector("#admin-next")?.addEventListener("click", () => {
  clearInvalid();
  controller.next(cooperativeValues());
});
document
  .querySelector("#admin-back")
  ?.addEventListener("click", () => controller.back());
controller.start();

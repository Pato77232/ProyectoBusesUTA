import { createApiClient } from "../api/api-client.js";
import {
  FIELD_MESSAGES,
  logoSource,
  previousLogoSource,
} from "./cooperative-profile-core.js";
import {
  createCooperativeProfileController,
  formValues,
} from "./cooperative-profile-controller.js";
import { applyBranding } from "./cooperative-branding.js";

const status = document.querySelector("#profile-status");
const content = document.querySelector("#profile-content");
const login = document.querySelector("#profile-login");
const form = document.querySelector("#profile-form");
const logoForm = document.querySelector("#logo-form");
const preview = document.querySelector("#logo-preview");
const emptyLogo = document.querySelector("#logo-empty");
const main = document.querySelector("main");
const previousSection = document.querySelector("#previous-logo-section");
const previousLogo = document.querySelector("#previous-logo");
const restoreButton = document.querySelector("#restore-logo");
const fields = Object.keys(FIELD_MESSAGES);

// CRF-000066: la sección del logo anterior solo se muestra si el servidor tiene uno.
previousLogo.addEventListener("load", () => {
  previousSection.hidden = false;
});
previousLogo.addEventListener("error", () => {
  previousSection.hidden = true;
});
function showPreviousLogo(profile) {
  const source = previousLogoSource(profile);
  if (!source) {
    previousSection.hidden = true;
    previousLogo.removeAttribute("src");
    return;
  }
  previousLogo.alt = `Logo anterior de ${profile.name}`;
  previousLogo.src = source;
}

function input(field) {
  return document.querySelector(`[data-field="${field}"]`);
}
function clearErrors() {
  for (const field of fields) {
    input(field)?.removeAttribute("aria-invalid");
    const message = document.querySelector(`#${field}-error`);
    if (message) {
      message.hidden = true;
      message.textContent = "";
    }
  }
}
function announce(message, tone) {
  status.textContent = message;
  status.dataset.tone = tone;
  status.hidden = false;
}
function fill(profile) {
  const values = formValues(profile);
  for (const [field, value] of Object.entries(values)) input(field).value = value;
  const source = logoSource(profile);
  preview.hidden = !source;
  emptyLogo.hidden = Boolean(source);
  if (source) {
    preview.src = source;
    preview.alt = `Logo de ${profile.name}`;
  }
  showPreviousLogo(profile);
  applyBranding(document, {
    name: profile.name,
    primaryColor: profile.primaryColor,
    secondaryColor: profile.secondaryColor,
    logoSrc: source,
  });
}

const controller = createCooperativeProfileController({
  client: createApiClient(),
  view: {
    render({ mode, message, profile }) {
      announce(message, mode === "ready" ? "info" : "error");
      content.hidden = mode !== "ready";
      login.hidden = !["signed-out", "forbidden", "error"].includes(mode);
      main.setAttribute("aria-busy", String(mode === "checking"));
      if (profile) fill(profile);
      if (mode !== "checking") status.focus();
    },
    setBusy(busy) {
      for (const fieldset of document.querySelectorAll("#profile-content fieldset"))
        fieldset.disabled = busy;
    },
    showError({ field, message }) {
      clearErrors();
      announce(message, "error");
      const element = field && input(field);
      if (!element) return status.focus();
      element.setAttribute("aria-invalid", "true");
      const error = document.querySelector(`#${field}-error`);
      error.textContent = message;
      error.hidden = false;
      element.focus();
    },
    saved({ message, profile }) {
      clearErrors();
      announce(message, "success");
      fill(profile);
      status.focus();
    },
  },
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = {};
  for (const field of fields.filter((name) => name !== "logo"))
    values[field] = input(field).value;
  controller.save(values);
});
logoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  controller.uploadLogo(input("logo").files[0]);
});
restoreButton.addEventListener("click", () =>
  controller.restoreLogo((message) => globalThis.confirm(message)),
);

controller.start();

import { clearFieldErrors, showFieldError } from "../forms/field-errors.js";

export function createRegisterView(root) {
  const form = root.querySelector("form");
  const fields = form.querySelector("fieldset");
  const status = root.querySelector("#register-status");
  const email = root.querySelector("#register-email");
  const password = root.querySelector("#register-password");
  const confirmation = root.querySelector("#register-confirmation");

  function render({ mode, message, errorField }) {
    status.textContent = message;
    form.hidden = mode === "success" || mode === "uncertain";
    fields.disabled = mode !== "form";
    root
      .querySelector("main")
      .setAttribute("aria-busy", String(mode === "submitting"));
    // VALID-01: el mensaje del campo con el problema se muestra junto a él.
    clearFieldErrors(form);
    if (errorField) {
      const input =
        errorField === "email"
          ? email
          : errorField === "confirmation"
            ? confirmation
            : password;
      showFieldError(input, message);
      input.focus();
    } else if (mode !== "form") {
      status.focus();
    }
  }

  return {
    render,
    clearPassword: () => {
      password.value = "";
      confirmation.value = "";
    },
  };
}

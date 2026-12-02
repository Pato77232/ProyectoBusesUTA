import { essentialsProblems } from "./customer-profile.js";

const REGISTER_PATH = "/api/v1/auth/register";
const PROFILE_FIELDS = ["fullName", "identificationNumber", "birthDate"];
const MIN_PASSWORD_LENGTH = 15;
const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;

const ERRORS = {
  VALIDATION_ERROR: "Revisa el correo y la contraseña e inténtalo de nuevo.",
  CSRF_TOKEN_INVALID: "La solicitud venció. Vuelve a intentar el registro.",
  REGISTRATION_CONFLICT: "No se pudo completar el registro.",
};

export function createRegisterController({
  client,
  view,
  onRegistered = () => {},
  today,
}) {
  let state = "form";

  // CRF-000023: `profile` (nombre, cédula y nacimiento) se valida y se envía con la cuenta.
  async function submit({ email, password, confirmation, profile }) {
    if (state !== "form") return;
    if (profile !== undefined) {
      const problems = essentialsProblems(profile, today);
      const field = PROFILE_FIELDS.find((name) => problems[name]);
      if (field) {
        view.clearPassword();
        view.render({
          mode: "form",
          message: problems[field],
          errorField: field,
        });
        return;
      }
    }
    const validEmail =
      typeof email === "string" &&
      email.trim().length <= MAX_EMAIL_LENGTH &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim());
    const length = typeof password === "string" ? [...password].length : 0;
    if (
      !validEmail ||
      length < MIN_PASSWORD_LENGTH ||
      length > MAX_PASSWORD_LENGTH ||
      password !== confirmation
    ) {
      view.clearPassword();
      view.render({
        mode: "form",
        message: !validEmail
          ? "Introduce un correo electrónico válido (máximo 254 caracteres)."
          : length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH
            ? "La contraseña debe tener entre 15 y 128 caracteres."
            : "Las contraseñas no coinciden.",
        errorField: !validEmail
          ? "email"
          : password !== confirmation
            ? "confirmation"
            : "password",
      });
      return;
    }

    state = "submitting";
    view.render({ mode: state, message: "Creando tu cuenta…" });
    let registeredEmail = null;
    try {
      await client.request(REGISTER_PATH, {
        method: "POST",
        data: {
          email,
          password,
          ...(profile !== undefined
            ? {
                fullName: profile.fullName.trim(),
                identificationNumber: profile.identificationNumber.trim(),
                birthDate: profile.birthDate,
              }
            : {}),
        },
      });
      state = "success";
      view.render({
        mode: state,
        message: "Tu cuenta se creó. Abriendo el inicio de sesión…",
      });
      registeredEmail = email.trim();
    } catch (error) {
      // VALID-01: el servidor indica el campo; el mensaje se muestra junto a él.
      if (["email", "password", ...PROFILE_FIELDS].includes(error?.field)) {
        state = "form";
        view.render({
          mode: state,
          message: error.message,
          errorField: error.field,
        });
        return;
      }
      state = ERRORS[error.code] ? "form" : "uncertain";
      view.render({
        mode: state,
        message:
          ERRORS[error.code] ||
          "No pudimos confirmar si la cuenta se creó. Compruébalo desde Iniciar sesión antes de volver a intentarlo.",
      });
    } finally {
      view.clearPassword();
    }
    if (registeredEmail) onRegistered(registeredEmail);
  }

  return { submit };
}

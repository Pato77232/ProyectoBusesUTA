// CRF-000023 (C-23): Mi perfil. Datos fundamentales obligatorios (la cédula se fija la
// primera vez) y facturación opcional, completa o vacía.
import {
  ACCOUNT_PAGE,
  BILLING_FIELDS,
  PROFILE_PATH,
  billingProblems,
  essentialsProblems,
} from "./customer-profile.js";

const ESSENTIAL_FIELDS = ["fullName", "identificationNumber", "birthDate"];
const SERVER_ERRORS = {
  PROFILE_IDENTIFICATION_TAKEN:
    "Esta cédula ya está registrada en otra cuenta.",
  PROFILE_IDENTIFICATION_LOCKED:
    "La cédula de tu cuenta ya no se puede cambiar.",
  CSRF_TOKEN_INVALID: "La protección del formulario venció. Vuelve a guardar.",
};

/** Campo de la pantalla para un `field` del servidor («billing.phone» → billing.phone). */
function screenField(field) {
  if (ESSENTIAL_FIELDS.includes(field)) return field;
  if (field === "billing") return "billing.identification";
  const [group, name] = String(field ?? "").split(".");
  return group === "billing" && BILLING_FIELDS.includes(name) ? field : null;
}

export function createProfileController({
  client,
  view,
  navigate,
  next = ACCOUNT_PAGE,
  required = false,
  today,
}) {
  let busy = false;
  let locked = false;

  async function start() {
    view.loading("Cargando tus datos…");
    try {
      const result = await client.request(PROFILE_PATH);
      locked = Boolean(result?.profile);
      view.show({
        email: result?.email ?? "",
        profile: result?.profile ?? null,
        locked,
        required: required || !result?.complete,
      });
    } catch (error) {
      if (error?.status === 401 || error?.status === 403)
        view.signedOut(
          "Inicia sesión con una cuenta de cliente para ver tus datos.",
        );
      else
        view.failed(
          "No pudimos cargar tus datos. Comprueba la conexión y actualiza la página.",
        );
    }
  }

  async function save(values) {
    if (busy) return;
    const essentials = essentialsProblems(values, today);
    const billing = billingProblems(values.billing);
    const problems = [
      ...ESSENTIAL_FIELDS.filter((field) => essentials[field]).map((field) => [
        field,
        essentials[field],
      ]),
      ...BILLING_FIELDS.filter((field) => billing[field]).map((field) => [
        "billing." + field,
        billing[field],
      ]),
    ];
    if (problems.length) {
      view.invalid(problems);
      return;
    }
    const filled = BILLING_FIELDS.some((field) =>
      values.billing[field]?.trim(),
    );
    busy = true;
    view.saving("Guardando tus datos…");
    try {
      const result = await client.request(PROFILE_PATH, {
        method: "PUT",
        data: {
          fullName: values.fullName.trim(),
          identificationNumber: values.identificationNumber.trim(),
          birthDate: values.birthDate,
          billing: filled
            ? Object.fromEntries(
                BILLING_FIELDS.map((field) => [
                  field,
                  values.billing[field].trim(),
                ]),
              )
            : null,
        },
      });
      locked = true;
      if (required) {
        navigate(next);
        return;
      }
      view.saved("Tus datos se guardaron.", {
        email: result?.email ?? "",
        profile: result?.profile ?? null,
        locked,
      });
    } catch (error) {
      const field = screenField(error?.field);
      if (field)
        view.invalid([[field, SERVER_ERRORS[error.code] ?? error.message]]);
      else
        view.failed(
          SERVER_ERRORS[error?.code] ??
            (error?.status === 401
              ? "Tu sesión terminó. Inicia sesión de nuevo."
              : "No pudimos guardar tus datos. Inténtalo de nuevo."),
          true,
        );
    } finally {
      busy = false;
    }
  }

  return { start, save };
}

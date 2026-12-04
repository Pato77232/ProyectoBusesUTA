import {
  FIELD_MESSAGES,
  LOGO_PATH,
  PROFILE_PATH,
  RESTORE_CONFIRMATION,
  RESTORE_LOGO_PATH,
  SESSION_PATH,
  fieldFromError,
  validateLogo,
  validateProfile,
} from "./cooperative-profile-core.js";

const DEFAULT_PRIMARY = "#202020";
const DEFAULT_SECONDARY = "#f5f5f5";

function sessionMessage(error) {
  if (error?.status === 401)
    return ["signed-out", "Tu sesión terminó. Inicia sesión de nuevo."];
  if (error?.status === 403)
    return ["forbidden", "Esta pantalla es solo para administradores de cooperativa."];
  return ["error", "No pudimos cargar el perfil. Revisa la conexión e inténtalo de nuevo."];
}

/** Valores del formulario a partir del perfil del servidor. */
export function formValues(profile) {
  return {
    name: profile.name ?? "",
    phone: profile.phone ?? "",
    address: profile.address ?? "",
    description: profile.description ?? "",
    primaryColor: profile.primaryColor ?? DEFAULT_PRIMARY,
    secondaryColor: profile.secondaryColor ?? DEFAULT_SECONDARY,
  };
}

export function createCooperativeProfileController({ client, view }) {
  let busy = false;

  function failed(error, fallback) {
    const field = fieldFromError(error);
    if (error?.status === 401 || error?.status === 403) {
      const [mode, message] = sessionMessage(error);
      return view.render({ mode, message });
    }
    view.showError({
      field: FIELD_MESSAGES[field] ? field : null,
      message: FIELD_MESSAGES[field] ?? error?.message ?? fallback,
    });
  }

  async function start() {
    view.render({ mode: "checking", message: "Comprobando tu sesión…" });
    try {
      const { user } = (await client.request(SESSION_PATH)) ?? {};
      if (user?.role !== "COOPERATIVE_ADMIN") {
        const [mode, message] = sessionMessage({ status: 403 });
        return view.render({ mode, message });
      }
      const { profile } = await client.request(PROFILE_PATH);
      view.render({ mode: "ready", message: "Perfil de tu cooperativa.", profile });
    } catch (error) {
      const [mode, message] = sessionMessage(error);
      view.render({ mode, message });
    }
  }

  async function save(values) {
    if (busy) return;
    const field = validateProfile(values);
    if (field) return view.showError({ field, message: FIELD_MESSAGES[field] });
    busy = true;
    view.setBusy(true);
    try {
      const { profile } = await client.request(PROFILE_PATH, {
        method: "PATCH",
        data: {
          name: values.name,
          phone: values.phone,
          address: values.address,
          description: values.description,
          primaryColor: values.primaryColor,
          secondaryColor: values.secondaryColor,
        },
      });
      view.saved({ message: "Perfil guardado.", profile });
    } catch (error) {
      failed(error, "No pudimos guardar el perfil.");
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  async function uploadLogo(file) {
    if (busy) return;
    if (!validateLogo(file))
      return view.showError({ field: "logo", message: FIELD_MESSAGES.logo });
    busy = true;
    view.setBusy(true);
    try {
      const formData = new FormData();
      formData.append("logo", file, file.name);
      const { profile } = await client.request(LOGO_PATH, { method: "PUT", formData });
      view.saved({ message: "Logo actualizado.", profile });
    } catch (error) {
      failed(error, "No pudimos subir el logo.");
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  // CRF-000066: restituye el logo anterior tras confirmar, porque reemplaza el logo visible.
  async function restoreLogo(confirm) {
    if (busy || !confirm(RESTORE_CONFIRMATION)) return;
    busy = true;
    view.setBusy(true);
    try {
      const { profile } = await client.request(RESTORE_LOGO_PATH, { method: "POST" });
      view.saved({ message: "Se restituyó el logo anterior.", profile });
    } catch (error) {
      failed(error, "No pudimos restituir el logo anterior.");
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  return { start, save, uploadLogo, restoreLogo };
}

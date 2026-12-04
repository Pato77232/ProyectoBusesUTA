import {
  fetchCooperatives,
  paths,
  requireRole,
  validateAccount,
} from "./admin-core.js";
import {
  isValidEcuadorianRuc,
  isValidEmail,
  normalizeEcuadorianPhone,
} from "../forms/field-rules.js";

// TENANTS-02 (CRF-000012): la cooperativa y su administrador se registran juntos en dos pasos.
const COOPERATIVE_STEP = 1;
const ADMIN_STEP = 2;

// VALID-01 (CRF-000011): mismas reglas que el servidor para RUC, correo y teléfono.
function validateCooperative({ name, ruc, email, phone }) {
  if (typeof name !== "string" || !name.trim()) {
    return { field: "name", message: "Introduce el nombre de la cooperativa." };
  }
  if (typeof ruc !== "string" || !/^\d{13}$/u.test(ruc.trim())) {
    return {
      field: "ruc",
      message: "El RUC debe tener exactamente 13 dígitos.",
    };
  }
  if (!isValidEcuadorianRuc(ruc.trim())) {
    return {
      field: "ruc",
      message:
        "El RUC no es válido: revisa la provincia, el establecimiento (001) y el dígito verificador.",
    };
  }
  if (email?.trim() && !isValidEmail(email)) {
    return {
      field: "email",
      message: "Introduce un correo válido o deja el campo vacío.",
    };
  }
  if (phone?.trim() && !normalizeEcuadorianPhone(phone)) {
    return {
      field: "phone",
      message:
        "Usa un celular de 10 dígitos (09XXXXXXXX) o un fijo de 9 dígitos (0[2-7]XXXXXXX), o deja el campo vacío.",
    };
  }
  return null;
}

// VALID-01: campo que indica el servidor → nombre del campo en el formulario y su paso.
const SERVER_FIELDS = {
  "cooperative.name": ["name", COOPERATIVE_STEP],
  "cooperative.ruc": ["ruc", COOPERATIVE_STEP],
  "cooperative.email": ["email", COOPERATIVE_STEP],
  "cooperative.phone": ["phone", COOPERATIVE_STEP],
  "cooperative.address": ["address", COOPERATIVE_STEP],
  "admin.email": ["adminEmail", ADMIN_STEP],
  "admin.password": ["password", ADMIN_STEP],
};

/** El correo de la cuenta usa el campo `adminEmail` para no confundirse con el de contacto. */
function validateAdmin({ adminEmail, password, confirmation }) {
  const invalid = validateAccount({
    email: adminEmail,
    password,
    confirmation,
  });
  if (!invalid) return null;
  return {
    ...invalid,
    field: invalid.field === "email" ? "adminEmail" : invalid.field,
    message:
      invalid.field === "email"
        ? "Introduce un correo válido para la cuenta del administrador."
        : invalid.message,
  };
}

export function createCooperativesController({ client, view }) {
  let authorized = false;
  let busy = false;
  let uncertain = false;
  let cooperatives = [];

  function findCooperative(id) {
    return cooperatives.find((item) => item.id === id);
  }

  function reportManagementError(error) {
    if (error?.status === 401 || error?.status === 403) {
      authorized = false;
      view.deny(
        error.status === 401
          ? "Tu sesión terminó. Inicia sesión de nuevo."
          : "Esta cuenta no tiene acceso.",
      );
      return;
    }
    view.notice(
      error?.message ||
        "No se pudo guardar el cambio. Revisa los datos e inténtalo de nuevo.",
    );
  }

  async function refresh() {
    try {
      cooperatives = await fetchCooperatives(client);
      view.showCooperatives(cooperatives, null, {
        edit: loadForEdit,
        setStatus: changeStatus,
      });
      view.notice(
        cooperatives.length
          ? "Catálogo actualizado."
          : "Todavía no hay cooperativas.",
      );
    } catch (error) {
      if (error?.status === 401) {
        authorized = false;
        view.deny("Tu sesión terminó. Inicia sesión de nuevo.");
      } else if (error?.status === 403) {
        authorized = false;
        view.deny("Esta cuenta no tiene acceso.");
      } else
        view.notice(
          "No pudimos cargar el catálogo. Puedes reintentar la consulta.",
        );
    }
  }

  async function loadForEdit(id) {
    if (!authorized || busy || uncertain) return;
    busy = true;
    view.setBusy(true);
    try {
      const result = await client.request(`${paths.cooperatives}/${id}`);
      if (result?.cooperative?.id !== id)
        throw new Error("La respuesta de la cooperativa es inválida.");
      view.showCooperativeEditor(result.cooperative, (values) =>
        save(id, values),
      );
      view.notice(`Editando ${result.cooperative.name}.`);
    } catch (error) {
      reportManagementError(error);
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  async function save(id, values) {
    if (!authorized || busy || uncertain) return;
    busy = true;
    view.setBusy(true);
    try {
      await client.request(`${paths.cooperatives}/${id}`, {
        method: "PATCH",
        data: values,
      });
      view.clearCooperativeEditor();
      await refresh();
      view.notice("Datos de la cooperativa actualizados.");
    } catch (error) {
      reportManagementError(error);
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    if (
      !authorized ||
      busy ||
      uncertain ||
      !["ACTIVE", "INACTIVE"].includes(status)
    )
      return;
    const cooperative = findCooperative(id);
    if (!cooperative || !view.confirmStatusChange(cooperative, status)) return;
    busy = true;
    view.setBusy(true);
    try {
      await client.request(`${paths.cooperatives}/${id}/status`, {
        method: "PATCH",
        data: { status },
      });
      await refresh();
      view.notice(
        status === "INACTIVE"
          ? "Cooperativa inactivada. Se conservaron sus datos; sus viajes ya no se muestran y las cuentas operativas quedan bloqueadas."
          : "Cooperativa reactivada. Sus viajes y cuentas operativas vuelven a estar disponibles.",
      );
    } catch (error) {
      reportManagementError(error);
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  async function start() {
    view.setBusy(true);
    try {
      const user = await requireRole(client, "SYSTEM_ADMIN");
      authorized = true;
      view.showAccess(user);
      view.showStep(COOPERATIVE_STEP);
      await refresh();
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        view.deny(
          error.status === 401
            ? "Tu sesión terminó. Inicia sesión de nuevo."
            : "Esta cuenta no tiene acceso a esta pantalla.",
        );
      } else {
        view.notice(
          "No pudimos comprobar tu sesión. Actualiza la página para reintentar.",
        );
      }
    } finally {
      view.setBusy(false);
    }
  }

  /** Siguiente: solo avanza si los datos de la cooperativa son válidos. */
  function next(values) {
    if (!authorized || busy || uncertain) return false;
    view.clearResult();
    const invalid = validateCooperative(values);
    if (invalid) {
      view.invalid(invalid.field, invalid.message);
      return false;
    }
    // El aviso va primero: showStep deja el foco en el primer campo del paso 2.
    view.notice(
      "Paso 2 de 2: crea la cuenta del administrador principal de la cooperativa.",
    );
    view.showStep(ADMIN_STEP);
    return true;
  }

  function back() {
    if (busy) return;
    view.showStep(COOPERATIVE_STEP);
  }

  function fail(error) {
    if (
      error?.status === 401 ||
      (error?.status === 403 && error?.code !== "CSRF_TOKEN_INVALID")
    ) {
      view.deny(
        "Tu sesión no permite esta operación. Inicia sesión con un administrador del sistema.",
      );
    } else if (SERVER_FIELDS[error?.field]) {
      const [field, step] = SERVER_FIELDS[error.field];
      view.showStep(step);
      view.invalid(field, error.message);
    } else if (error?.code === "COOPERATIVE_ALREADY_EXISTS") {
      view.showStep(COOPERATIVE_STEP);
      view.invalid(
        "ruc",
        "Ya existe una cooperativa con ese RUC. No se creó nada; revisa el RUC.",
      );
    } else if (error?.code === "ADMIN_ALREADY_EXISTS") {
      view.invalid(
        "adminEmail",
        "Ya existe una cuenta con ese correo. No se creó nada; usa otro correo.",
      );
    } else if (error?.code === "ADMIN_VALIDATION_ERROR") {
      view.invalid(
        "adminEmail",
        "Revisa el correo y la contraseña del administrador.",
      );
    } else if (error?.status === 400 || error?.code === "CSRF_TOKEN_INVALID") {
      view.notice("Revisa los datos y vuelve a intentarlo.");
    } else {
      uncertain = true;
      view.notice(
        "No pudimos confirmar el alta. Consulta el catálogo antes de repetirla.",
      );
      view.lockUncertain();
    }
  }

  async function submit(values) {
    if (!authorized || busy || uncertain) return;
    view.clearResult();
    const cooperativeProblem = validateCooperative(values);
    if (cooperativeProblem) {
      view.showStep(COOPERATIVE_STEP);
      view.invalid(cooperativeProblem.field, cooperativeProblem.message);
      return;
    }
    const adminProblem = validateAdmin(values);
    if (adminProblem) {
      view.invalid(adminProblem.field, adminProblem.message);
      return;
    }
    const { name, ruc, email, phone, address, adminEmail, password } = values;
    busy = true;
    view.setBusy(true);
    view.notice("Registrando la cooperativa y su administrador…");
    try {
      const result = await client.request(paths.cooperatives, {
        method: "POST",
        data: {
          cooperative: {
            name,
            ruc,
            email: email || null,
            phone: phone || null,
            address: address || null,
          },
          admin: { email: adminEmail.trim(), password },
        },
      });
      const cooperative = result?.cooperative;
      const admin = result?.admin;
      if (
        typeof cooperative?.id !== "string" ||
        cooperative.ruc !== ruc.trim() ||
        admin?.cooperative_id !== cooperative.id
      ) {
        throw new Error("Respuesta de alta inválida.");
      }
      view.clearSecrets();
      view.showCreated(cooperative, admin);
      view.showStep(COOPERATIVE_STEP);
      // El catálogo se refresca antes del aviso para que este no quede sustituido.
      await refresh();
      view.notice(
        "Se registraron la cooperativa y su administrador. Ya puede iniciar sesión.",
      );
    } catch (error) {
      fail(error);
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  return { start, refresh, next, back, submit };
}

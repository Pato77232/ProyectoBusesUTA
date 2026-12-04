// CRF-000069: reglas de la pantalla de validación de abordaje (sin DOM).
export const BOARDINGS_PATH = "/api/v1/tickets/boardings";
export const SESSION_PATH = "/api/v1/auth/me";
export const STAFF_ROLES = Object.freeze(["CLERK", "COOPERATIVE_ADMIN"]);
const QR_PREFIX = "TRANSVIAJE:TICKET:";
const CODE_PATTERN = /^[A-Z2-7]{26}$/u;

export const MESSAGES = Object.freeze({
  invalid: "Escanea el QR del boleto o escribe su código de 26 caracteres.",
  notFound: "No hay un boleto válido de tu cooperativa con este código.",
  forbidden: "Solo el personal de la cooperativa puede validar abordajes.",
  signedOut: "Tu sesión terminó. Inicia sesión de nuevo.",
  error:
    "No se pudo validar el boleto. Revisa la conexión e inténtalo de nuevo.",
  noCamera:
    "Este navegador no puede leer el QR con la cámara. Escribe o pega el código del boleto.",
  cameraDenied:
    "No se pudo usar la cámara. Revisa el permiso o escribe el código.",
});

/** Código del boleto desde el QR leído o el texto escrito; null si no es válido. */
export function boardingCodeFrom(text) {
  if (typeof text !== "string") return null;
  const value = text.trim().toUpperCase().replace(/\s+/gu, "");
  const code = value.startsWith(QR_PREFIX)
    ? value.slice(QR_PREFIX.length)
    : value;
  return CODE_PATTERN.test(code) ? code : null;
}

export const isStaff = (user) =>
  STAFF_ROLES.includes(user?.role) && typeof user?.cooperative_id === "string";

// CRF-000030 T4: el chofer también valida; el backend lo limita a su viaje en curso.
export const DRIVER_ROLE = "DRIVER";
export const canValidateBoarding = (user) =>
  isStaff(user) ||
  (user?.role === DRIVER_ROLE && typeof user?.cooperative_id === "string");

const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  dateStyle: "medium",
  timeStyle: "short",
});

/** Resultado listo para mostrar: tono, título y líneas de detalle. */
export function boardingResult(boarding) {
  const { passenger, trip } = boarding;
  return {
    tone: "success",
    title: "Abordaje confirmado",
    lines: [
      `Pasajero: ${passenger.fullName} (${passenger.number} de ${passenger.total})`,
      `Viaje: ${trip.origin} → ${trip.destination}`,
      `Salida: ${dateTime.format(new Date(trip.departureAt))}`,
      `Boleto: ${boarding.code}`,
    ],
  };
}

/** Mensaje de rechazo según el error de la API. */
export function boardingFailure(error) {
  // CRF-000030 T4: el chofer valida con su viaje en curso; al finalizar se cierra para todos.
  if (error?.code === "BOARDING_TRIP_NOT_IN_PROGRESS")
    return {
      tone: "warning",
      title: "Viaje no iniciado",
      lines: [error.message],
    };
  if (error?.code === "BOARDING_TRIP_FINISHED")
    return {
      tone: "warning",
      title: "Viaje finalizado",
      lines: [error.message],
    };
  if (error?.code === "BOARDING_ALREADY_USED")
    return {
      tone: "warning",
      title: "Boleto ya usado",
      lines: [error.message],
    };
  if (error?.status === 401)
    return {
      tone: "error",
      title: "Sesión vencida",
      lines: [MESSAGES.signedOut],
    };
  if (error?.status === 403)
    return {
      tone: "error",
      title: "Acceso no permitido",
      lines: [MESSAGES.forbidden],
    };
  if (error?.status === 404)
    return {
      tone: "error",
      title: "Boleto no válido",
      lines: [MESSAGES.notFound],
    };
  if (error?.status === 400)
    return {
      tone: "error",
      title: "Código no válido",
      lines: [MESSAGES.invalid],
    };
  return {
    tone: "error",
    title: "No se pudo validar",
    lines: [MESSAGES.error],
  };
}

/** Controlador sin DOM: comprueba la sesión y valida códigos sin envíos simultáneos. */
export function createBoardingController({ client, view }) {
  let busy = false;

  async function start() {
    view.render({ mode: "checking", message: "Comprobando tu sesión…" });
    try {
      const { user } = (await client.request(SESSION_PATH)) ?? {};
      if (!canValidateBoarding(user))
        return view.render({ mode: "forbidden", message: MESSAGES.forbidden });
      view.render({
        mode: "ready",
        message: "Escanea o escribe el código del boleto.",
      });
    } catch (error) {
      view.render(
        error?.status === 401
          ? { mode: "signed-out", message: MESSAGES.signedOut }
          : { mode: "error", message: MESSAGES.error },
      );
    }
  }

  async function validate(text) {
    if (busy) return;
    const code = boardingCodeFrom(text);
    if (!code)
      return view.result({
        tone: "error",
        title: "Código no válido",
        lines: [MESSAGES.invalid],
      });
    busy = true;
    view.setBusy(true);
    try {
      const { boarding } = await client.request(BOARDINGS_PATH, {
        method: "POST",
        data: { qr: code },
      });
      view.result(boardingResult(boarding));
    } catch (error) {
      view.result(boardingFailure(error));
    } finally {
      busy = false;
      view.setBusy(false);
    }
  }

  return { start, validate };
}

// FLEET-11 (CRF-000001): estado operativo de los buses en la flota.
const ACTIVE = "ACTIVE";
const INACTIVE = "INACTIVE";

/** El servidor siempre informa el estado; un resumen sin estado se muestra como activo. */
export function busStatus(bus) {
  return bus?.status === INACTIVE ? INACTIVE : ACTIVE;
}

export function isKnownStatus(value) {
  return value === undefined || value === ACTIVE || value === INACTIVE;
}

export function statusLabel(status) {
  return status === INACTIVE ? "Inactivo" : "Activo";
}

export function nextStatus(status) {
  return status === INACTIVE ? ACTIVE : INACTIVE;
}

/** Texto del botón y de la confirmación para pasar el bus a `target`. */
export function statusChange(bus, target) {
  const unit = `la unidad ${bus.unitNumber} (${bus.plate})`;
  if (target === INACTIVE)
    return {
      action: "Inactivar",
      confirm: "Sí, inactivar",
      question: `¿Inactivar ${unit}?`,
      detail:
        "No se podrá elegir al programar nuevas hojas de ruta. Los viajes ya publicados, su historial y los boletos vendidos se conservan.",
      done: `La unidad ${bus.unitNumber} quedó inactiva.`,
    };
  return {
    action: "Activar",
    confirm: "Sí, activar",
    question: `¿Activar ${unit}?`,
    detail: "Volverá a estar disponible para programar hojas de ruta.",
    done: `La unidad ${bus.unitNumber} quedó activa.`,
  };
}

export function statusErrorMessage(error) {
  if (error?.status === 404)
    return "Ese bus ya no está disponible en tu cooperativa. Actualiza el inventario.";
  if (error?.code === "CSRF_TOKEN_INVALID")
    return "La protección del formulario se renovó. Pulsa el botón otra vez.";
  if (error?.status === 400)
    return "No se pudo cambiar el estado: el valor enviado no es válido.";
  return "No se pudo cambiar el estado. Comprueba la conexión e inténtalo de nuevo.";
}

export { ACTIVE, INACTIVE };

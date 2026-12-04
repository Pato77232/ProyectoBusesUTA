// CRF-000030 T2/T3: reglas de presentación del panel del chofer. El backend
// vuelve a validar la ventana y el chofer asignado en cada operación.
export const START_WINDOW_MINUTES = 60;
const MS_PER_MINUTE = 60 * 1000;

export const STATUS_LABELS = Object.freeze({
  SCHEDULED: "Programado",
  IN_PROGRESS: "En curso",
  FINISHED: "Finalizado",
});

export function statusLabel(status) {
  return STATUS_LABELS[status] ?? "Desconocido";
}

/** Acción disponible para el viaje en este momento, o un motivo si no hay ninguna. */
export function tripAction(trip, now = new Date()) {
  const current = now.getTime();
  if (trip.status === "FINISHED")
    return { action: null, reason: "Viaje cerrado." };
  if (trip.status === "IN_PROGRESS") return { action: "finish" };
  const opensAt =
    Date.parse(trip.departureAt) - START_WINDOW_MINUTES * MS_PER_MINUTE;
  if (current < opensAt)
    return {
      action: null,
      reason: `Se habilita ${START_WINDOW_MINUTES} minutos antes de la salida.`,
    };
  if (current >= Date.parse(trip.arrivalAt))
    return { action: null, reason: "Pasó la hora de llegada sin iniciarse." };
  return { action: "start" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Valida la respuesta del backend antes de mostrarla. */
export function readTrips(response) {
  const trips = response?.trips;
  if (!Array.isArray(trips)) throw new Error("Respuesta de viajes inválida.");
  for (const trip of trips) {
    if (
      !UUID.test(trip?.id ?? "") ||
      !Object.hasOwn(STATUS_LABELS, trip.status) ||
      Number.isNaN(Date.parse(trip.departureAt)) ||
      Number.isNaN(Date.parse(trip.arrivalAt))
    )
      throw new Error("Respuesta de viajes inválida.");
  }
  return trips;
}

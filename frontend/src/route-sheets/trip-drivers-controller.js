import { isUuid } from "./contracts.js";

const SESSION_PATH = "/api/v1/auth/me";

function readAssignments(response) {
  const { trips, drivers } = response ?? {};
  if (
    !Array.isArray(trips) ||
    !Array.isArray(drivers) ||
    !trips.every((trip) => isUuid(trip?.id)) ||
    !drivers.every(
      (driver) => isUuid(driver?.id) && typeof driver.email === "string",
    )
  )
    throw new Error("Respuesta de asignaciones inválida.");
  return { trips, drivers };
}

// CRF-000030 T1c: el administrador elige el chofer de cada viaje de una hoja publicada.
// Solo se cambia mientras el viaje no se ha iniciado; el backend lo vuelve a validar.
export function createTripDriversController({ client, view, routeSheetId }) {
  const base = `/api/v1/route-sheets/${encodeURIComponent(routeSheetId ?? "")}`;
  let state = { trips: [], drivers: [] };
  let busy = false;
  let allowed = false;

  const show = (mode, message) =>
    view.render({ mode, message, busy, ...state });

  async function load(message) {
    state = readAssignments(await client.request(`${base}/drivers`));
    show(
      "ready",
      message ??
        (state.drivers.length
          ? "Elige el chofer de cada viaje."
          : "Tu cooperativa todavía no tiene choferes. Créalos en «Choferes»."),
    );
  }

  async function start() {
    show("loading", "Comprobando tu sesión…");
    if (!isUuid(routeSheetId)) {
      show("invalid", "Abre esta página desde una hoja de ruta publicada.");
      return;
    }
    try {
      const user = (await client.request(SESSION_PATH))?.user;
      if (user?.role !== "COOPERATIVE_ADMIN") {
        show(
          "forbidden",
          "Solo el administrador de la cooperativa asigna choferes.",
        );
        return;
      }
      allowed = true;
      await load();
    } catch (error) {
      if (error?.status === 401)
        show("signed-out", "Inicia sesión para asignar choferes.");
      else show("error", error?.message || "No se pudieron cargar los viajes.");
    }
  }

  async function assign(tripId, driverId) {
    if (!allowed || busy || !state.trips.some((trip) => trip.id === tripId))
      return;
    busy = true;
    show("ready", "Guardando…");
    const path = `${base}/trips/${encodeURIComponent(tripId)}/driver`;
    try {
      if (driverId)
        await client.request(path, { method: "PUT", data: { driverId } });
      else await client.request(path, { method: "DELETE" });
      busy = false;
      await load(driverId ? "Chofer asignado." : "Asignación retirada.");
    } catch (error) {
      busy = false;
      const message = error?.message || "No se pudo guardar la asignación.";
      try {
        await load(message);
      } catch {
        show("error", message);
      }
    }
  }

  return { start, assign };
}

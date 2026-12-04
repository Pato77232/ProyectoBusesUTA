import { readTrips, tripAction } from "./driver-trips-model.js";

const SESSION_PATH = "/api/v1/auth/me";
const TRIPS_PATH = "/api/v1/route-sheets/driver/trips";
const CONFIRMATIONS = {
  start: "Viaje iniciado.",
  finish: "Viaje finalizado.",
};

// CRF-000030 T2/T3: el chofer ve sus viajes asignados, los inicia y los finaliza.
export function createDriverTripsController({
  client,
  view,
  now = () => new Date(),
}) {
  let trips = [];
  let busy = false;
  let allowed = false;

  const show = (mode, message) =>
    view.render({
      mode,
      message,
      busy,
      trips: trips.map((trip) => ({ ...trip, ...tripAction(trip, now()) })),
    });

  async function load(message) {
    trips = readTrips(await client.request(TRIPS_PATH));
    show(
      "ready",
      message ??
        (trips.length
          ? "Tus viajes asignados."
          : "No tienes viajes asignados."),
    );
  }

  async function start() {
    show("loading", "Comprobando tu sesión…");
    try {
      const user = (await client.request(SESSION_PATH))?.user;
      if (user?.role !== "DRIVER") {
        show("forbidden", "Esta página es solo para choferes.");
        return;
      }
      allowed = true;
      await load();
    } catch (error) {
      if (error?.status === 401)
        show("signed-out", "Inicia sesión para ver tus viajes.");
      else show("error", "No se pudieron cargar tus viajes. Intenta de nuevo.");
    }
  }

  async function act(tripId, action) {
    const trip = trips.find((item) => item.id === tripId);
    if (!allowed || busy || !trip || tripAction(trip, now()).action !== action)
      return;
    busy = true;
    show("ready", "Guardando…");
    try {
      await client.request(
        `${TRIPS_PATH}/${encodeURIComponent(tripId)}/${action}`,
        { method: "POST" },
      );
      busy = false;
      await load(CONFIRMATIONS[action]);
    } catch (error) {
      busy = false;
      const message = error?.message || "No se pudo guardar. Intenta de nuevo.";
      try {
        await load(message);
      } catch {
        show("error", message);
      }
    }
  }

  return { start, act, refresh: () => allowed && load() };
}

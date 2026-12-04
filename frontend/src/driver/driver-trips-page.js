import { createApiClient } from "../api/api-client.js";
import { createDriverTripsController } from "./driver-trips-controller.js";
import { statusLabel } from "./driver-trips-model.js";

const ZONE = "America/Guayaquil";
const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});
const ACTION_LABELS = { start: "Iniciar viaje", finish: "Finalizar viaje" };

const find = (selector) => document.querySelector(selector);
function node(tag, text, className) {
  const created = document.createElement(tag);
  if (text !== undefined) created.textContent = text;
  if (className) created.className = className;
  return created;
}

function renderTrip(trip, busy) {
  const row = node("tr");
  row.append(
    node("td", dateTime.format(new Date(trip.departureAt))),
    node("td", dateTime.format(new Date(trip.arrivalAt))),
    node("td", `${trip.origin} → ${trip.destination}`),
    node("td", trip.plate ?? "—"),
    node("td", statusLabel(trip.status)),
  );
  const cell = node("td");
  if (trip.action) {
    const button = node(
      "button",
      ACTION_LABELS[trip.action],
      trip.action === "start"
        ? "btn btn-dark btn-sm"
        : "btn btn-outline-dark btn-sm",
    );
    button.type = "button";
    button.dataset.tripId = trip.id;
    button.dataset.action = trip.action;
    button.disabled = busy;
    cell.append(button);
  }
  if (trip.status === "IN_PROGRESS" || trip.status === "FINISHED") {
    const manifest = node(
      "a",
      "Hoja de pasajeros",
      "btn btn-outline-dark btn-sm ms-2",
    );
    manifest.href = `/pages/hoja-pasajeros-chofer.html?tripId=${encodeURIComponent(trip.id)}`;
    cell.append(manifest);
    // CRF-000030 T7: reporte imprimible del viaje finalizado.
    if (trip.status === "FINISHED") {
      const report = node("a", "Reporte del viaje", "btn btn-dark btn-sm ms-2");
      report.href = `/pages/reporte-viaje-chofer.html?tripId=${encodeURIComponent(trip.id)}`;
      cell.append(report);
    }
  }
  if (trip.status === "IN_PROGRESS") {
    // CRF-000030 T4: con el viaje en curso se validan los boletos al abordar.
    const boarding = node("a", "Validar abordaje", "btn btn-dark btn-sm ms-2");
    boarding.href = "/pages/validar-abordaje.html";
    // CRF-000030 T5: venta a bordo del viaje en curso.
    const sale = node("a", "Venta a bordo", "btn btn-outline-dark btn-sm ms-2");
    sale.href = `/pages/venta-a-bordo.html?tripId=${encodeURIComponent(trip.id)}`;
    cell.append(boarding, sale);
  }
  if (
    !trip.action &&
    trip.status !== "IN_PROGRESS" &&
    trip.status !== "FINISHED"
  ) {
    cell.append(node("span", trip.reason ?? "", "text-body-secondary small"));
  }
  row.append(cell);
  return row;
}

const view = {
  render({ mode, message, busy, trips }) {
    find("#driver-status").textContent = message;
    find("#driver-login").hidden = mode !== "signed-out";
    find("#driver-refresh").hidden = mode !== "ready";
    find("#driver-refresh").disabled = busy;
    find("#driver-table").hidden = mode !== "ready" || trips.length === 0;
    find("#driver-trips").replaceChildren(
      ...trips.map((trip) => renderTrip(trip, busy)),
    );
  },
};

const controller = createDriverTripsController({
  client: createApiClient(),
  view,
});
find("#driver-trips").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (
    button.dataset.action === "finish" &&
    !document.defaultView.confirm(
      "¿Finalizar el viaje? Se cierra el abordaje y la venta a bordo.",
    )
  )
    return;
  controller.act(button.dataset.tripId, button.dataset.action);
});
find("#driver-refresh").addEventListener("click", () => controller.refresh());
controller.start();

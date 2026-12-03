import { createApiClient } from "../api/api-client.js";
import { createTripDriversController } from "./trip-drivers-controller.js";

const ZONE = "America/Guayaquil";
const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});
const STATUS = {
  SCHEDULED: "Programado",
  IN_PROGRESS: "En curso",
  FINISHED: "Finalizado",
};

const find = (selector) => document.querySelector(selector);
function node(tag, text) {
  const created = document.createElement(tag);
  if (text !== undefined) created.textContent = text;
  return created;
}

function driverSelect(trip, drivers, busy) {
  const select = node("select");
  select.className = "form-select form-select-sm";
  select.dataset.tripId = trip.id;
  select.setAttribute(
    "aria-label",
    `Chofer de ${trip.origin} → ${trip.destination}, salida ${dateTime.format(new Date(trip.departureAt))}`,
  );
  const empty = node("option", "Sin chofer");
  empty.value = "";
  select.append(empty);
  for (const driver of drivers) {
    const option = node("option", driver.email);
    option.value = driver.id;
    select.append(option);
  }
  select.value = trip.driverId ?? "";
  // El viaje iniciado o vencido ya no admite cambios.
  select.disabled =
    busy ||
    trip.status !== "SCHEDULED" ||
    Date.parse(trip.arrivalAt) <= Date.now();
  return select;
}

const view = {
  render({ mode, message, busy, trips, drivers }) {
    find("#assign-status").textContent = message;
    find("#assign-login").hidden = mode !== "signed-out";
    find("#assign-table").hidden = mode !== "ready" || trips.length === 0;
    find("#assign-rows").replaceChildren(
      ...trips.map((trip) => {
        const row = node("tr");
        row.append(
          node("td", dateTime.format(new Date(trip.departureAt))),
          node("td", `${trip.origin} → ${trip.destination}`),
          node("td", trip.plate ?? "—"),
          node("td", STATUS[trip.status] ?? trip.status),
        );
        const cell = node("td");
        cell.append(driverSelect(trip, drivers, busy));
        row.append(cell);
        return row;
      }),
    );
  },
};

const controller = createTripDriversController({
  client: createApiClient(),
  view,
  routeSheetId: new URLSearchParams(document.defaultView.location.search).get(
    "id",
  ),
});
find("#assign-rows").addEventListener("change", (event) => {
  const select = event.target.closest("select[data-trip-id]");
  if (select) controller.assign(select.dataset.tripId, select.value);
});
controller.start();

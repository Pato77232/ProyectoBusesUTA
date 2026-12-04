import { createApiClient } from "../api/api-client.js";
import { readTripReport } from "./trip-report.js";
import { formatCents } from "./onboard-sale-model.js";

// CRF-000030 T7: página imprimible del reporte del viaje.
const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  dateStyle: "medium",
  timeStyle: "short",
});
const find = (selector) => document.querySelector(selector);
const when = (value) => (value ? dateTime.format(new Date(value)) : "—");
function row(cells, tag = "td") {
  const tr = document.createElement("tr");
  for (const value of cells) {
    const cell = document.createElement(tag);
    cell.textContent = value;
    tr.append(cell);
  }
  return tr;
}

function render({ trip, totals, passengers }) {
  find("#report-trip").replaceChildren(
    ...[
      ["Ruta", `${trip.origin} → ${trip.destination}`],
      ["Salida programada", when(trip.departureAt)],
      ["Bus", trip.plate ?? "—"],
      ["Chofer", trip.driverEmail ?? "—"],
      ["Inicio del viaje", when(trip.startedAt)],
      ["Fin del viaje", when(trip.finishedAt)],
    ].map((cells) => row(cells)),
  );
  find("#report-totals").replaceChildren(
    ...[
      ["Boletos vendidos", String(totals.sold)],
      ["Abordaron", String(totals.boarded)],
      ["No abordaron", String(totals.notBoarded)],
      ["Ventas a bordo", String(totals.onboardSales)],
      ["Efectivo de ventas a bordo", formatCents(totals.onboardCashCents)],
    ].map((cells) => row(cells)),
  );
  find("#report-passengers").replaceChildren(
    ...passengers.map((p) =>
      row([p.fullName, `Asiento ${p.seatNumber}`, p.status]),
    ),
  );
  find("#report-content").hidden = false;
}

async function load() {
  const status = find("#report-status");
  const tripId = new URLSearchParams(location.search).get("tripId");
  if (!tripId) {
    status.textContent = "No se indicó el viaje.";
    return;
  }
  try {
    render(
      readTripReport(
        await createApiClient().request(
          `/api/v1/tickets/driver/trips/${encodeURIComponent(tripId)}/report`,
        ),
      ),
    );
    status.textContent = "Reporte listo para imprimir.";
    find("#report-print").hidden = false;
  } catch (error) {
    status.textContent =
      error?.status === 409
        ? "El reporte se genera al finalizar el viaje."
        : error?.status === 404
          ? "No se encontró el viaje asignado."
          : "No se pudo cargar el reporte. Intenta otra vez.";
  }
}

find("#report-print").addEventListener("click", () =>
  document.defaultView.print(),
);
load();

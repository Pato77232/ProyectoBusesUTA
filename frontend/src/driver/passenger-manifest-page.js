import { createApiClient } from "../api/api-client.js";
import { readPassengerManifest } from "./passenger-manifest.js";

const status = document.querySelector("#manifest-status");
const table = document.querySelector("#manifest-table");
const rows = document.querySelector("#manifest-passengers");
const tripId = new URLSearchParams(location.search).get("tripId");

async function load() {
  if (!tripId) {
    status.textContent = "No se indicó el viaje.";
    return;
  }
  try {
    const response = await createApiClient().request(
      `/api/v1/tickets/driver/trips/${encodeURIComponent(tripId)}/passengers`,
    );
    const passengers = readPassengerManifest(response);
    rows.replaceChildren(
      ...passengers.map((passenger) => {
        const row = document.createElement("tr");
        for (const value of [
          passenger.fullName,
          `Asiento ${passenger.seatNumber}`,
          passenger.status,
        ]) {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.append(cell);
        }
        return row;
      }),
    );
    table.hidden = false;
    status.textContent = passengers.length
      ? "Lista actualizada."
      : "Todavía no hay boletos vendidos para este viaje.";
  } catch (error) {
    status.textContent =
      error?.status === 404
        ? "No se encontró el viaje asignado."
        : "No se pudo cargar la hoja de pasajeros. Intenta actualizar.";
  }
}

document.querySelector("#manifest-refresh").addEventListener("click", load);
load();

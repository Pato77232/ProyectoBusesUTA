import { createApiClient } from "../api/api-client.js";
import {
  applyBranding,
  loadCooperativeBranding,
} from "../admin/cooperative-branding.js";
import { readTripContext } from "../bookings/api.js";

const client = createApiClient();
const doc = document;

// La marca del viaje prevalece sobre la cuenta que esté consultando la compra.
async function loadBranding() {
  if (doc.defaultView.location.pathname.endsWith("/reservas.html")) {
    const context = readTripContext(doc.defaultView.location.search);
    if (!context) return;
    const { tripId, ...segment } = context;
    try {
      const { branding } = await client.request(
        `/api/v1/trips/${encodeURIComponent(tripId)}/branding?${new URLSearchParams(segment)}`,
      );
      if (typeof branding?.name === "string") applyBranding(doc, branding);
    } catch {
      // La identidad es complementaria y no impide reservar.
    }
    return;
  }
  await loadCooperativeBranding({ client, document: doc });
}

// El despliegue nativo conserva teclado, foco y anuncio de estado del navegador.
for (const nav of doc.querySelectorAll(".site-header nav")) {
  if (nav.querySelector(".brand")) continue;
  const menu = doc.createElement("details");
  menu.className = "compact-menu";
  const toggle = doc.createElement("summary");
  toggle.textContent = "Menú";
  nav.before(menu);
  menu.append(toggle, nav);
  menu.hidden = nav.hidden;
  new doc.defaultView.MutationObserver(() => {
    menu.hidden = nav.hidden;
  }).observe(nav, { attributes: true, attributeFilter: ["hidden"] });
  const wide = doc.defaultView.matchMedia("(min-width: 768px)");
  const sync = () => {
    menu.open = wide.matches;
  };
  sync();
  wide.addEventListener("change", sync);
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !wide.matches) {
      menu.open = false;
      toggle.focus();
    }
  });
}
loadBranding();

// Las etiquetas móviles proceden de los encabezados de la misma tabla.
const driverTable = doc.querySelector("#driver-table");
if (driverTable) {
  const labels = [...driverTable.querySelectorAll("thead th")].map((cell) =>
    cell.textContent.trim(),
  );
  const labelRows = () => {
    for (const row of driverTable.querySelectorAll("tbody tr"))
      [...row.cells].forEach((cell, index) => {
        cell.dataset.label = labels[index] ?? "";
      });
  };
  labelRows();
  new doc.defaultView.MutationObserver(labelRows).observe(
    driverTable.tBodies[0],
    { childList: true, subtree: true },
  );
}
for (const table of doc.querySelectorAll(".table-responsive")) {
  table.tabIndex = 0;
  table.setAttribute("role", "region");
  table.setAttribute("aria-label", "Tabla con desplazamiento horizontal");
}

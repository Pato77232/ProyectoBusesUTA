import { createApiClient } from "../api/api-client.js";
import { createEditorController } from "./editor-controller.js";
import { createEditorView } from "./editor-view.js";
import { mountBusReplacement } from "./bus-replacement.js";
let controller;
const view = createEditorView(document, {
  swapDaily: (...args) => controller.swapDaily(...args),
  edit: (...args) => controller.edit(...args),
  required: (...args) => controller.required(...args),
  removeService: (...args) => controller.removeService(...args),
  agenda: (...args) => controller.agenda(...args),
  activity: (...args) => controller.activity(...args),
  block: (...args) => controller.block(...args),
  reload: () => controller.reload(),
  reconcile: () => controller.reconcile(),
  cancel: () => controller.cancel(),
  confirm: () => controller.confirm(),
  lifecycle: (kind) => controller.reviewLifecycle(kind),
});
const params = new URLSearchParams(globalThis.location.search);
const sheetId =
  [...params.keys()].some((key) => key !== "id") ||
  params.getAll("id").length !== 1
    ? ""
    : params.get("id");
const client = createApiClient();
controller = createEditorController({
  client,
  sheetId,
  view,
});
const busReplacement = mountBusReplacement({ document, client, sheetId });
document.querySelector("#program-form").addEventListener("submit", (event) => {
  event.preventDefault();
  controller.review("programming");
});
document.querySelector("#tariff-form").addEventListener("submit", (event) => {
  event.preventDefault();
  controller.review("tariff");
});
globalThis.addEventListener("beforeunload", (event) => {
  if (controller.hasUnsaved()) {
    event.preventDefault();
    event.returnValue = "";
  }
});
controller.load();
busReplacement.load();

document
  .querySelector("#daily-generate")
  .addEventListener("click", () => controller.generate());

const historyButton = document.querySelector("#load-history");
historyButton.addEventListener("click", async () => {
  const status = document.querySelector("#history-status");
  const results = document.querySelector("#history-versions");
  historyButton.disabled = true;
  results.replaceChildren();
  status.textContent = "Cargando historial…";
  try {
    const { versions } = await client.request(
      `/api/v1/route-sheets/${encodeURIComponent(sheetId)}/versions`,
    );
    status.textContent = versions.length ? "" : "Todavía no existen versiones registradas";
    for (const version of versions) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      const action = version.action === "PUBLISH" ? "Publicación" : "Guardado";
      const date = new Date(version.created_at).toLocaleString("es-EC");
      summary.textContent = `Versión ${version.version_number} · ${action} · ${date} · Autor ${version.author_id}`;
      details.append(summary);
      for (const [title, rows] of [["Asignaciones", version.assignments], ["Descansos", version.rest_days]]) {
        const heading = document.createElement("h3");
        heading.textContent = title;
        const list = document.createElement("ul");
        for (const row of rows) {
          const item = document.createElement("li");
          const start = row.departure_at ?? row.start_at ?? row.rest_date;
          const end = row.arrival_at ?? row.end_at;
          item.textContent = [
            `Bus ${row.bus_id}`,
            row.frequency_id && `Frecuencia ${row.frequency_id}`,
            start && new Date(start).toLocaleString("es-EC"),
            end && new Date(end).toLocaleString("es-EC"),
            row.reason,
          ].filter(Boolean).join(" · ");
          list.append(item);
        }
        if (!rows.length) {
          const item = document.createElement("li");
          item.textContent = "Sin registros";
          list.append(item);
        }
        details.append(heading, list);
      }
      results.append(details);
    }
  } catch {
    status.textContent = "No se pudo consultar el historial. Intenta de nuevo.";
  } finally {
    historyButton.disabled = false;
  }
});

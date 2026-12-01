import { createApiClient } from "../api/api-client.js";
import { createSeatLayoutAccess } from "./seat-layout-access.js";
import { blankLayout } from "./layout-editor-state.js";
import { mountLayoutEditor } from "./layout-editor-view.js";
const client = createApiClient();
const query = (selector) => document.querySelector(selector);
const endpoint = "/api/v1/seat-layouts";
let editor,
  current = null,
  dirty = false,
  busy = false;
function status(text) {
  query("#layout-status").textContent = text;
}
function changed() {
  if (access.allowed) dirty = true;
}
function load(layout) {
  query("#layout-rows").value = layout.decks[0].rows;
  query("#layout-floors").value = layout.decks.length;
  current =
    layout.id && layout.arrangement === "CUSTOM"
      ? { id: layout.id, version: layout.version }
      : null;
  query("#layout-name").value = layout.name || "";
  query("#layout-version").textContent = current
    ? `Versión ${current.version}. Guardar crea una versión nueva; los buses existentes conservan su copia.`
    : "Plantilla nueva. Guardar crea un diseño privado de tu cooperativa.";
  editor = mountLayoutEditor(query("#layout-editor"), layout, changed);
  dirty = false;
}
const discard = () =>
  !dirty ||
  globalThis.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?");
function withdrawEditor(error) {
  editor = null;
  current = null;
  dirty = false;
  query("#layout-form").reset();
  query("#layout-list").replaceChildren();
  query("#layout-editor").replaceChildren();
  query("#layout-content").hidden = true;
  query("#layout-fields").disabled = true;
  query("#layout-refresh").disabled = true;
  query("#layout-login").hidden = false;
  query("#layout-clerk").hidden = error.role !== "CLERK";
}
const access = createSeatLayoutAccess({ client, onRevoked: withdrawEditor });
const session = () => access.verify();
function setBusy(value) {
  busy = value;
  query("#layout-fields").disabled = value || !access.allowed;
  query("#layout-refresh").disabled = value || !access.allowed;
}
async function refresh() {
  const { seatLayouts } = await client.request(endpoint);
  const list = query("#layout-list");
  list.replaceChildren();
  for (const layout of seatLayouts) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-outline-dark";
    button.textContent = `${layout.name} · ${layout.capacity} asientos · ${layout.arrangement === "CUSTOM" ? "Tu diseño v" + layout.version : "Base para copiar"}`;
    button.addEventListener("click", () => {
      if (access.allowed && !busy && discard()) {
        load(layout);
        status("Plantilla cargada. Puedes editarla.");
      }
    });
    list.append(button);
  }
  if (!seatLayouts.some((l) => l.arrangement === "CUSTOM"))
    status(
      "Aún no tienes diseños propios. Empieza con una base o una cuadrícula nueva.",
    );
}
function failure(error) {
  if (error.status === 401 || error.status === 403) access.revoke(error);
  status(
    error.status === 401
      ? "Tu sesión venció. Inicia sesión para continuar."
      : error.message ||
          "No se pudo completar la operación. Conservamos el diseño; comprueba la conexión.",
  );
  if (error.status === 401 || error.status === 403)
    query("#layout-status").focus();
}
async function save(copy = false) {
  if (busy || !access.allowed || !query("#layout-form").reportValidity())
    return;
  setBusy(true);
  status("Guardando plantilla…");
  try {
    await session();
    const data = {
      name: query("#layout-name").value,
      decks: editor.data().decks,
    };
    const updating = current && !copy;
    if (updating) data.expectedVersion = current.version;
    const { seatLayout } = await client.request(
      updating ? endpoint + "/" + current.id : endpoint,
      { method: updating ? "PUT" : "POST", data },
    );
    load(seatLayout);
    await refresh();
    status(
      `Plantilla «${seatLayout.name}» guardada, versión ${seatLayout.version}, ${seatLayout.capacity} asientos. Ya puedes elegirla al registrar un bus nuevo.`,
    );
  } catch (error) {
    failure(error);
  } finally {
    setBusy(false);
  }
}
query("#layout-form").addEventListener("submit", (event) => {
  event.preventDefault();
  save();
});
query("#layout-name").addEventListener("input", changed);
query("#layout-copy").addEventListener("click", () => save(true));
query("#layout-new").addEventListener("click", () => {
  if (!access.allowed || busy) return;
  try {
    const layout = blankLayout(
      Number(query("#layout-rows").value),
      Number(query("#layout-floors").value),
    );
    if (discard()) {
      load(layout);
      status("Cuadrícula nueva. Coloca asientos y servicios.");
    }
  } catch (error) {
    failure(error);
  }
});
query("#layout-refresh").addEventListener("click", async () => {
  if (!access.allowed || busy) return;
  setBusy(true);
  try {
    await session();
    await refresh();
    status("Lista actualizada. El borrador del editor se conserva.");
  } catch (error) {
    failure(error);
  } finally {
    setBusy(false);
  }
});
globalThis.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});
async function start() {
  try {
    await session();
    load(blankLayout());
    await refresh();
    query("#layout-content").hidden = false;
    setBusy(false);
  } catch (error) {
    failure(error);
  }
}
start();

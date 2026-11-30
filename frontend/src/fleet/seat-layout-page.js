import { createApiClient } from "../api/api-client.js";
import { blankLayout } from "./layout-editor-state.js";
import { mountLayoutEditor } from "./layout-editor-view.js";
const client = createApiClient();
const query = (selector) => document.querySelector(selector);
const endpoint = "/api/v1/seat-layouts";
let editor,
  current = null,
  dirty = false,
  busy = false,
  actor = null;
function status(text) {
  query("#layout-status").textContent = text;
}
function changed() {
  dirty = true;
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
async function session() {
  const { user } = await client.request("/api/v1/auth/me");
  if (user?.role !== "COOPERATIVE_ADMIN")
    throw new Error("Necesitas una sesión de administrador de cooperativa.");
  if (
    actor &&
    (actor.id !== user.id || actor.cooperative_id !== user.cooperative_id)
  )
    throw new Error("La sesión cambió. Recarga la página para continuar.");
  actor = { id: user.id, cooperative_id: user.cooperative_id };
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
      if (!busy && discard()) {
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
  status(
    error.status === 401
      ? "Tu sesión venció. Inicia sesión para continuar."
      : error.message ||
          "No se pudo completar la operación. Conservamos el diseño; comprueba la conexión.",
  );
  if (error.status === 401) query("#layout-login").hidden = false;
}
async function save(copy = false) {
  if (busy || !query("#layout-form").reportValidity()) return;
  busy = true;
  query("#layout-fields").disabled = true;
  query("#layout-refresh").disabled = true;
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
    busy = false;
    query("#layout-fields").disabled = false;
    query("#layout-refresh").disabled = false;
  }
}
query("#layout-form").addEventListener("submit", (event) => {
  event.preventDefault();
  save();
});
query("#layout-name").addEventListener("input", changed);
query("#layout-copy").addEventListener("click", () => save(true));
query("#layout-new").addEventListener("click", () => {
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
  try {
    await session();
    await refresh();
    status("Lista actualizada. El borrador del editor se conserva.");
  } catch (error) {
    failure(error);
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
  } catch (error) {
    failure(error);
  }
}
start();

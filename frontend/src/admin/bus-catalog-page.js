import { createApiClient } from "../api/api-client.js";
const client = createApiClient();
const form = document.querySelector("#catalog-form");
const fields = form.querySelector("fieldset");
const kind = document.querySelector("#catalog-kind");
const name = document.querySelector("#catalog-name");
const list = document.querySelector("#catalog-list");
const status = document.querySelector("#catalog-status");
const cancel = document.querySelector("#catalog-cancel");
const save = document.querySelector("#catalog-save");
let editing = null,
  busy = false,
  actorId = null,
  denied = false;
function notice(text) {
  status.textContent = text;
  status.focus();
}
function reset() {
  editing = null;
  name.value = "";
  cancel.hidden = true;
  save.textContent = "Crear opción";
}
function lock() {
  denied = true;
  fields.disabled = true;
  form.hidden = true;
  list.replaceChildren();
  document.querySelector("#catalog-login").hidden = false;
}
async function session() {
  const { user } = await client.request("/api/v1/auth/me");
  if (user?.role !== "SYSTEM_ADMIN" || (actorId && actorId !== user.id)) {
    lock();
    throw new Error("Necesitas la sesión de Administración General.");
  }
  actorId = user.id;
}
function endpoint() {
  return `/api/v1/bus-catalogs/${kind.value}`;
}
function button(text, action) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = "btn btn-outline-dark";
  node.textContent = text;
  node.disabled = busy;
  node.addEventListener("click", action);
  return node;
}
async function load() {
  const { entries } = await client.request(endpoint());
  list.replaceChildren();
  for (const entry of entries) {
    const item = document.createElement("li");
    item.className =
      "list-group-item d-flex gap-2 flex-wrap align-items-center";
    const text = document.createElement("span");
    text.className = "me-auto";
    text.textContent = `${entry.name} · ${entry.status === "ACTIVE" ? "Activa" : "Inactiva"}`;
    item.append(
      text,
      button("Editar", () => {
        editing = entry.id;
        name.value = entry.name;
        cancel.hidden = false;
        save.textContent = "Guardar cambios";
        name.focus();
      }),
      button(entry.status === "ACTIVE" ? "Desactivar" : "Reactivar", () =>
        run(async () => {
          await client.request(`${endpoint()}/${entry.id}`, {
            method: "PATCH",
            data: { status: entry.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" },
          });
          await load();
          notice(
            "Estado actualizado. Los buses existentes conservan sus datos.",
          );
        }),
      ),
    );
    list.append(item);
  }
  if (!entries.length) {
    const item = document.createElement("li");
    item.className = "list-group-item";
    item.textContent =
      "Todavía no hay opciones. Crea la primera para habilitar su selección en los buses.";
    list.append(item);
  }
}
async function run(action) {
  if (busy || denied) return;
  busy = true;
  fields.disabled = true;
  list.querySelectorAll("button").forEach((node) => {
    node.disabled = true;
  });
  try {
    await session();
    await action();
  } catch (error) {
    if ([401, 403].includes(error.status)) lock();
    notice(
      error.message ||
        "No pudimos completar la operación. Comprueba la conexión y reintenta.",
    );
  } finally {
    busy = false;
    fields.disabled = denied;
    list.querySelectorAll("button").forEach((node) => {
      node.disabled = denied;
    });
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  run(async () => {
    await client.request(editing ? `${endpoint()}/${editing}` : endpoint(), {
      method: editing ? "PATCH" : "POST",
      data: { name: name.value },
    });
    reset();
    await load();
    notice("Opción guardada.");
  });
});
kind.addEventListener("change", () =>
  run(async () => {
    reset();
    await load();
    notice("Lista actualizada.");
  }),
);
cancel.addEventListener("click", reset);
document.querySelector("#catalog-refresh").addEventListener("click", () =>
  run(async () => {
    await load();
    notice("Lista actualizada.");
  }),
);
run(async () => {
  form.hidden = false;
  await load();
  notice("Catálogos listos.");
});

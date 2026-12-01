import { createApiClient } from "../api/api-client.js";
import { typeLabel } from "./seat-types.js";
const api = createApiClient();
const form = document.querySelector("#type-form");
const status = document.querySelector("#type-status");
const list = document.querySelector("#type-list");
let editing = null;
let busy = false;
let actor = null;
function notice(text) {
  status.textContent = text;
  status.focus();
}
function reset() {
  editing = null;
  form.reset();
  form.elements.pricingCategory.disabled = false;
  document.querySelector("#type-submit").textContent = "Crear tipo";
  document.querySelector("#type-cancel").hidden = true;
}
function action(label, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-outline-dark";
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}
async function session() {
  const { user } = await api.request("/api/v1/auth/me");
  if (
    user?.role !== "COOPERATIVE_ADMIN" ||
    !user.cooperative_id ||
    (actor &&
      (actor.id !== user.id || actor.cooperative_id !== user.cooperative_id))
  )
    throw new Error("Necesitas una sesión vigente de tu cooperativa.");
  actor = { id: user.id, cooperative_id: user.cooperative_id };
}
async function load() {
  const { seatTypes } = await api.request("/api/v1/seat-types");
  list.replaceChildren();
  for (const type of seatTypes) {
    const card = document.createElement("article");
    card.className = "admin-card";
    const title = document.createElement("h3");
    title.textContent = type.name;
    const swatch = document.createElement("span");
    swatch.className = "seat-type-swatch";
    swatch.style.backgroundColor = type.color;
    swatch.setAttribute("aria-hidden", "true");
    const detail = document.createElement("p");
    detail.textContent = `${typeLabel(type)} · ${type.color} · ${type.status === "ACTIVE" ? "Activo" : "Inactivo"}`;
    card.append(
      title,
      swatch,
      detail,
      action("Editar", () => {
        editing = type.id;
        form.elements.name.value = type.name;
        form.elements.color.value = type.color;
        form.elements.pricingCategory.value = type.pricingCategory;
        form.elements.pricingCategory.disabled = true;
        document.querySelector("#type-submit").textContent = "Guardar cambios";
        document.querySelector("#type-cancel").hidden = false;
        form.elements.name.focus();
      }),
    );
    if (type.systemCode !== "NORMAL")
      card.append(
        action(type.status === "ACTIVE" ? "Desactivar" : "Reactivar", () =>
          mutate(async () => {
            await api.request(`/api/v1/seat-types/${type.id}/status`, {
              method: "PATCH",
              data: {
                status: type.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
              },
            });
          }, "Estado actualizado. Las asignaciones existentes se conservan."),
        ),
      );
    list.append(card);
  }
  if (!seatTypes.length)
    list.textContent = "No hay tipos de asiento registrados.";
}
async function mutate(work, message) {
  if (busy) return;
  busy = true;
  document.querySelector("#type-fields").disabled = true;
  list.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
  });
  try {
    await session();
    await work();
    reset();
    await load();
    notice(message);
  } catch (error) {
    notice(
      error.message ||
        "No pudimos confirmar el resultado. Consulta la lista antes de volver a enviar.",
    );
  } finally {
    busy = false;
    document.querySelector("#type-fields").disabled = false;
    list.querySelectorAll("button").forEach((button) => {
      button.disabled = false;
    });
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = {
    name: form.elements.name.value,
    color: form.elements.color.value,
  };
  if (!editing) data.pricingCategory = form.elements.pricingCategory.value;
  const id = editing;
  mutate(
    () =>
      api.request("/api/v1/seat-types" + (id ? "/" + id : ""), {
        method: id ? "PATCH" : "POST",
        data,
      }),
    "Tipo guardado. Los cambios se aplican a nuevas configuraciones.",
  );
});
document.querySelector("#type-cancel").addEventListener("click", reset);
async function start() {
  try {
    await session();
    await load();
    document.querySelector("#type-fields").disabled = false;
    notice("Administra los tipos de tu cooperativa.");
  } catch (error) {
    notice(
      error.message ||
        "No pudimos cargar la pantalla. Recarga para volver a intentar.",
    );
  }
}
start();

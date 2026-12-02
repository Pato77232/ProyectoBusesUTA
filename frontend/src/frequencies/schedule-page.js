import { createApiClient } from "../api/api-client.js";
const client = createApiClient();
const form = document.querySelector("#schedule-form");
const fields = document.querySelector("#schedule-fields");
const select = document.querySelector("#frequency-id");
const times = document.querySelector("#schedule-times");
const status = document.querySelector("#schedule-status");
let frequencies = [],
  actor,
  busy = false;
async function verify() {
  const { user } = await client.request("/api/v1/auth/me");
  if (
    user?.role !== "COOPERATIVE_ADMIN" ||
    !user.cooperative_id ||
    (actor &&
      (user.id !== actor.id || user.cooperative_id !== actor.cooperative_id))
  )
    throw new Error(
      "Necesitas la misma sesión de administrador de cooperativa.",
    );
  actor = user;
}
function timeField(label, name) {
  const wrapper = document.createElement("div");
  const text = document.createElement("label");
  text.textContent = label;
  text.htmlFor = name;
  text.className = "form-label";
  const input = document.createElement("input");
  input.type = "time";
  input.id = name;
  input.name = name;
  input.required = true;
  input.className = "form-control mb-3";
  wrapper.append(text, input);
  times.append(wrapper);
}
function render() {
  times.replaceChildren();
  const f = frequencies.find((v) => v.id === select.value);
  if (!f) return;
  const info = document.createElement("p");
  info.textContent = `Salida ${f.departure_time} · Resolución ANT ${f.ant_resolution_number}`;
  times.append(info);
  f.stops.forEach((stop, i) => {
    timeField(`Llegada a ${stop}`, `arrival-${i}`);
    timeField(`Salida de ${stop}`, `departure-${i}`);
  });
  timeField("Llegada al destino", "arrival_time");
}
select.addEventListener("change", render);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  fields.disabled = true;
  try {
    await verify();
    const f = frequencies.find((v) => v.id === select.value);
    const data = {
      arrival_time: form.elements.arrival_time.value,
      stop_times: f.stops.map((_, i) => ({
        arrival_time: document.getElementById(`arrival-${i}`).value,
        departure_time: document.getElementById(`departure-${i}`).value,
      })),
    };
    await client.request(`/api/v1/frequencies/${f.id}/schedule`, {
      method: "PUT",
      data,
    });
    status.textContent =
      "Horarios guardados. Ya puedes generar la hoja de ruta.";
    frequencies = frequencies.filter((v) => v.id !== f.id);
    select.querySelector(`option[value="${f.id}"]`)?.remove();
    render();
  } catch (error) {
    status.textContent =
      error.message ||
      "No se pudieron guardar los horarios. Vuelve a consultar la frecuencia antes de reintentar.";
  } finally {
    busy = false;
    fields.disabled = !frequencies.length;
  }
});
try {
  await verify();
  const result = await client.request("/api/v1/frequencies");
  await verify();
  frequencies = result.frequencies.filter(
    (f) => f.status === "ACTIVE" && !f.schedule,
  );
  for (const f of frequencies) {
    const option = document.createElement("option");
    option.value = f.id;
    option.textContent = `${f.origin} → ${f.destination} · ${f.departure_time}`;
    select.append(option);
  }
  fields.disabled = !frequencies.length;
  status.textContent = frequencies.length
    ? "Selecciona una frecuencia sin horarios completos."
    : "No hay frecuencias activas pendientes de horarios.";
  render();
} catch (error) {
  status.textContent =
    error.message || "No se pudieron consultar las frecuencias.";
}

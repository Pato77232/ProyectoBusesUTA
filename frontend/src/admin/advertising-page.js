import { createApiClient } from "../api/api-client.js";
const client = createApiClient();
const el = (id) => document.getElementById(id);
const status = el("ad-status");
const notice = (message) => {
  status.textContent = message;
};
async function loadRoutes() {
  const { contract, routes } = await client.request("/api/v1/advertising/me");
  el("ad-quota-summary").textContent = contract
    ? `Cupo: ${routes.length} de ${contract.monthly_quota} rutas activas.`
    : "No tienes un acuerdo registrado.";
  const { trips } = await client.request("/api/v1/advertising/me/options");
  const select = el("ad-trip");
  select.replaceChildren();
  const empty = document.createElement("option");
  empty.value = "";
  empty.textContent = trips.length
    ? "Selecciona un viaje"
    : "No hay viajes publicados elegibles";
  select.append(empty);
  for (const trip of trips) {
    const option = document.createElement("option");
    option.value = trip.tripId;
    option.textContent = `${trip.originProvince} / ${trip.originCanton} → ${trip.destinationProvince} / ${trip.destinationCanton} · ${new Date(trip.boardingAt).toLocaleString("es-EC", { timeZone: "America/Guayaquil" })}`;
    select.append(option);
  }
  el("route-form").querySelector("button").disabled = !trips.length;
  const list = el("ad-list");
  list.replaceChildren();
  for (const route of routes) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${route.origin} → ${route.destination} `;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-outline-dark btn-sm";
    button.textContent = "Desactivar";
    button.setAttribute(
      "aria-label",
      `Desactivar ${route.origin} a ${route.destination}`,
    );
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await client.request(`/api/v1/advertising/me/routes/${route.id}`, {
          method: "DELETE",
        });
        await loadRoutes();
        notice("Ruta desactivada. El espacio quedó disponible.");
      } catch (error) {
        notice(error.message);
        button.disabled = false;
      }
    });
    item.append(label, button);
    list.append(item);
  }
}
async function loadContract() {
  const id = el("ad-coop").value;
  if (!id) return;
  const { contract, routes } = await client.request(
    `/api/v1/advertising/contracts/${id}`,
  );
  el("ad-quota").value = contract ? String(contract.monthly_quota) : "";
  el("ad-reference").value = contract?.agreement_reference || "";
  notice(
    contract
      ? `Acuerdo actual: ${routes.length} rutas activas de ${contract.monthly_quota}.`
      : "Esta cooperativa aún no tiene acuerdo.",
  );
}
el("ad-coop").addEventListener("change", () => {
  loadContract().catch((error) => notice(error.message));
});
el("contract-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await client.request(
      `/api/v1/advertising/contracts/${el("ad-coop").value}`,
      {
        method: "PUT",
        data: {
          quota: Number(el("ad-quota").value),
          reference: el("ad-reference").value,
        },
      },
    );
    await loadContract();
    notice("Acuerdo guardado.");
  } catch (error) {
    notice(error.message);
  }
});
el("route-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await client.request("/api/v1/advertising/me/routes", {
      method: "POST",
      data: {
        tripId: el("ad-trip").value,
      },
    });
    event.target.reset();
    await loadRoutes();
    notice("Ruta patrocinada este mes.");
  } catch (error) {
    notice(error.message);
  }
});
async function start() {
  try {
    const { user } = await client.request("/api/v1/auth/me");
    if (user.role === "SYSTEM_ADMIN") {
      const { cooperatives } = await client.request("/api/v1/cooperatives");
      for (const cooperative of cooperatives) {
        const option = document.createElement("option");
        option.value = cooperative.id;
        option.textContent = cooperative.name;
        el("ad-coop").append(option);
      }
      el("ad-contract").hidden = false;
      await loadContract();
    } else if (user.role === "COOPERATIVE_ADMIN") {
      await loadRoutes();
      el("ad-routes").hidden = false;
    } else {
      notice("Esta pantalla es solo para administradores.");
      return;
    }
    notice("Gestiona la publicidad de rutas.");
  } catch (error) {
    notice(error.message || "No se pudo comprobar la sesión.");
  }
}
start();

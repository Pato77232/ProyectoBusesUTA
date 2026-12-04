import { createApiClient } from "../api/api-client.js";
const client = createApiClient();
const el = (id) => document.getElementById(id);
const status = el("ad-status");
const notice = (message) => {
  status.textContent = message;
};
// Confirmación o error junto al formulario que se envió, no arriba de la página.
function report(resultId, message, kind = "success") {
  const box = el(resultId);
  box.className = `mb-3 alert ${kind === "error" ? "alert-danger" : "alert-success"}`;
  box.textContent = message;
  box.hidden = false;
}
function clearReport(resultId) {
  el(resultId).hidden = true;
  el(resultId).textContent = "";
}
async function withBusy(button, task) {
  button.disabled = true;
  try {
    return await task();
  } finally {
    button.disabled = false;
  }
}
function showBackLink(role) {
  const id = role === "SYSTEM_ADMIN" ? "ad-back-system" : "ad-back-cooperative";
  el(id).hidden = false;
}
function showLogin() {
  el("ad-login-link").hidden = false;
  notice("Inicia sesión para gestionar la publicidad de rutas.");
}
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
  el("ad-route-submit").disabled = !trips.length;
  const list = el("ad-list");
  list.replaceChildren();
  for (const route of routes) {
    const item = document.createElement("li");
    item.className =
      "d-flex flex-wrap align-items-center justify-content-between gap-2 border rounded p-2";
    const label = document.createElement("span");
    label.textContent = `${route.origin} → ${route.destination}`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-outline-dark btn-sm";
    button.textContent = "Desactivar";
    button.setAttribute(
      "aria-label",
      `Desactivar ${route.origin} a ${route.destination}`,
    );
    button.addEventListener("click", async () => {
      clearReport("ad-route-result");
      try {
        await withBusy(button, () =>
          client.request(`/api/v1/advertising/me/routes/${route.id}`, {
            method: "DELETE",
          }),
        );
        await loadRoutes();
        report(
          "ad-route-result",
          "Ruta desactivada. El espacio quedó disponible.",
        );
      } catch (error) {
        report("ad-route-result", error.message, "error");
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
  clearReport("ad-contract-result");
  loadContract().catch((error) =>
    report("ad-contract-result", error.message, "error"),
  );
});
el("contract-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearReport("ad-contract-result");
  const button = el("ad-contract-submit");
  try {
    const response = await withBusy(button, () =>
      client.request(`/api/v1/advertising/contracts/${el("ad-coop").value}`, {
        method: "PUT",
        data: {
          quota: Number(el("ad-quota").value),
          reference: el("ad-reference").value,
        },
      }),
    );
    // Solo se confirma si el servidor devuelve el acuerdo guardado.
    if (response?.status !== "OK" || !response.contract)
      throw new Error(
        "El servidor no confirmó el acuerdo. Revisa los datos e inténtalo de nuevo.",
      );
    const saved = response.contract;
    await loadContract();
    report(
      "ad-contract-result",
      `Acuerdo guardado: cupo mensual de ${saved.monthly_quota} rutas.${saved.agreement_reference ? ` Referencia: ${saved.agreement_reference}.` : ""}`,
    );
  } catch (error) {
    report("ad-contract-result", error.message, "error");
  }
});
el("route-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearReport("ad-route-result");
  const button = el("ad-route-submit");
  try {
    await withBusy(button, () =>
      client.request("/api/v1/advertising/me/routes", {
        method: "POST",
        data: { tripId: el("ad-trip").value },
      }),
    );
    event.target.reset();
    await loadRoutes();
    report("ad-route-result", "Ruta patrocinada este mes.");
  } catch (error) {
    report("ad-route-result", error.message, "error");
  }
});
async function start() {
  let user;
  try {
    ({ user } = await client.request("/api/v1/auth/me"));
  } catch (error) {
    if (error.status === 401) return showLogin();
    return notice(error.message || "No se pudo comprobar la sesión.");
  }
  try {
    showBackLink(user.role);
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
    notice(error.message || "No se pudo cargar la publicidad.");
  }
}
start();

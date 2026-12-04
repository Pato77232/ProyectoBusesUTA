import { createApiClient } from "../api/api-client.js";
import { createSearchController } from "./search-controller.js";
import {
  createUpcomingController,
  ecuadorDate,
  groupByDay,
  stopsText,
} from "./upcoming.js";
import { formatTripDuration } from "./format-trip-duration.js";
import { cooperativeIdentity } from "./cooperative-identity.js";
import { busDetails } from "./bus-details.js";
const form = document.querySelector("#search-form"),
  status = document.querySelector("#search-status"),
  list = document.querySelector("#search-results");
const money = new Intl.NumberFormat("es-EC", {
  style: "currency",
  currency: "USD",
});
const time = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  dateStyle: "medium",
  timeStyle: "short",
});
const node = (tag, text) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
// La tarjeta de próximas salidas conserva SEARCH-02; solo la búsqueda usa la jerarquía C-28.
function tripCard(trip, { highlightSearch = false } = {}) {
  const card = node("article", "");
  card.className = highlightSearch ? "form-card trip-search-card" : "form-card";
  const stops = Number.isSafeInteger(trip.stopCount)
    ? stopsText(trip.stopCount)
    : "";
  const route = node("h3", `${trip.origin} → ${trip.destination}`);
  // CRF-000062: foto del bus o logo junto al nombre de la cooperativa.
  const identity = cooperativeIdentity(trip, stops);

  if (highlightSearch) {
    route.className = "trip-search-route";
    const schedule = node("div", "");
    schedule.className = "trip-search-schedule";
    schedule.setAttribute("role", "group");
    schedule.setAttribute("aria-label", "Horarios del viaje");

    for (const [label, value] of [
      ["Salida", trip.boardingAt],
      ["Llegada", trip.arrivalAt],
    ]) {
      const point = node("div", "");
      point.className = "trip-search-point";
      const heading = node("span", label);
      heading.className = "trip-search-label";
      const tripTime = node("time", time.format(new Date(value)));
      tripTime.className = "trip-search-time";
      tripTime.setAttribute("datetime", value);
      point.append(heading, tripTime);
      schedule.append(point);
    }

    const fare = node("div", "");
    fare.className = "trip-search-fare";
    const fareLabel = node("span", "Tarifa base");
    fareLabel.className = "trip-search-fare-label";
    const price = node("strong", money.format(trip.amountCents / 100));
    price.className = "trip-search-price";
    fare.append(fareLabel, price);

    const supporting = node("div", "");
    supporting.className = "trip-search-supporting";

    const duration = formatTripDuration(trip.boardingAt, trip.arrivalAt);
    if (duration) {
      const durationLabel = node("p", `Duración aproximada: ${duration}`);
      durationLabel.className = "trip-search-duration";
      supporting.append(durationLabel);
    }

    const fareNote = node(
      "p",
      "El resumen aplica categoría y beneficios acreditados.",
    );
    fareNote.className = "trip-search-fare-note";
    supporting.append(fareNote);
    // C-28: el nombre de la cooperativa conserva su jerarquía secundaria.
    identity
      .querySelector(".trip-identity-name")
      .classList.add("trip-search-operator");
    card.append(route, identity, schedule, fare, supporting);
  } else {
    card.append(
      route,
      identity,
      node(
        "p",
        `Embarque: ${time.format(new Date(trip.boardingAt))} · Llegada: ${time.format(new Date(trip.arrivalAt))}`,
      ),
      node(
        "p",
        `Tarifa base: ${money.format(trip.amountCents / 100)}. El resumen aplica categoría y beneficios acreditados.`,
      ),
    );
  }

  if (trip.sponsored === true) {
    const badge = node("p", "Patrocinada");
    badge.className = "badge text-bg-dark";
    card.append(badge);
  }
  const link = node("a", "Ver asientos");
  link.className = "btn btn-primary";
  link.href =
    "/pages/reservas.html?" +
    new URLSearchParams({
      tripId: trip.tripId,
      fromPosition: trip.fromPosition,
      toPosition: trip.toPosition,
    });
  // CRF-000064: detalle del bus desplegable; va después de «Ver asientos», la acción principal.
  card.append(link, busDetails(trip, { client }));
  return card;
}
const client = createApiClient();
const upcomingSection = document.querySelector("#upcoming-section"),
  upcomingStatus = document.querySelector("#upcoming-status"),
  upcomingList = document.querySelector("#upcoming-list"),
  upcomingRefresh = document.querySelector("#upcoming-refresh"),
  showUpcoming = document.querySelector("#show-upcoming");
const upcoming = createUpcomingController({
  client,
  view: {
    busy(value) {
      upcomingRefresh.disabled = value;
      upcomingList.setAttribute("aria-busy", String(value));
    },
    show(mode, message, trips) {
      upcomingStatus.textContent = message;
      upcomingStatus.dataset.mode = mode;
      upcomingList.replaceChildren();
      for (const group of groupByDay(trips)) {
        const day = node("section", "");
        day.setAttribute("aria-label", group.label);
        const items = node("ul", "");
        items.className = "list-unstyled";
        for (const trip of group.trips) {
          const item = node("li", "");
          item.append(tripCard(trip));
          items.append(item);
        }
        day.append(node("h3", group.label), items);
        day.firstChild.className = "h5 mt-3";
        upcomingList.append(day);
      }
    },
  },
});
const controller = createSearchController({
  client,
  view: {
    busy(value) {
      form.querySelector("button").disabled = value;
      list.setAttribute("aria-busy", String(value));
    },
    show(mode, message, trips) {
      status.textContent = message;
      status.dataset.mode = mode;
      list.replaceChildren();
      for (const trip of trips) {
        const item = node("li", "");
        item.append(tripCard(trip, { highlightSearch: true }));
        list.append(item);
      }
      if (mode !== "loading") status.focus();
    },
  },
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  upcomingSection.hidden = true;
  showUpcoming.hidden = false;
  controller.search(Object.fromEntries(new FormData(form)));
});
showUpcoming.addEventListener("click", () => {
  list.replaceChildren();
  status.textContent =
    "Elige una de las próximas salidas o busca por ciudades y fecha.";
  showUpcoming.hidden = true;
  upcomingSection.hidden = false;
  upcoming.load();
});
upcomingRefresh.addEventListener("click", () => upcoming.load());
// La fecha empieza en hoy (hora de Ecuador) y no admite días pasados.
const dateInput = form.querySelector("#date");
dateInput.value = ecuadorDate(Date.now());
dateInput.min = dateInput.value;
const params = new URLSearchParams(globalThis.location.search);
for (const name of ["origin", "destination", "date", "passengers"]) {
  const value = params.get(name);
  if (value) form.elements[name].value = value;
}
if (params.has("origin") && params.has("destination") && params.has("date")) {
  upcomingSection.hidden = true;
  showUpcoming.hidden = false;
  controller.search(Object.fromEntries(new FormData(form)));
}
upcoming.load();

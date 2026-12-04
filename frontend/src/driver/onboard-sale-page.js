import { createApiClient } from "../api/api-client.js";
import { createOnboardSaleApi } from "./onboard-sale-api.js";
import { createOnboardSaleController } from "./onboard-sale-controller.js";
import { formatCents } from "./onboard-sale-model.js";

// CRF-000030 T5: pantalla de venta a bordo del chofer.
const find = (selector) => document.querySelector(selector);
function node(tag, text, className) {
  const created = document.createElement(tag);
  if (text !== undefined) created.textContent = text;
  if (className) created.className = className;
  return created;
}

function renderSegments(state) {
  const select = find("#onboard-segment");
  if (select.options.length - 1 === state.segments.length) return;
  select.replaceChildren(
    node("option", "Elige el tramo…"),
    ...state.segments.map((segment, index) => {
      const option = node("option", segment.label);
      option.value = String(index);
      return option;
    }),
  );
  select.options[0].value = "";
}

function renderSeats(state) {
  find("#onboard-seats").replaceChildren(
    ...state.seats.map((seat) => {
      const button = node(
        "button",
        String(seat.label),
        "btn btn-outline-dark onboard-seat",
      );
      button.type = "button";
      button.dataset.seatId = seat.seatId;
      button.setAttribute("aria-label", `Asiento ${seat.label}`);
      button.setAttribute(
        "aria-pressed",
        String(state.review?.seatId === seat.seatId),
      );
      button.disabled = state.busy || Boolean(state.review);
      return button;
    }),
  );
}

function renderTicket(ticket) {
  const target = find("#onboard-ticket");
  target.hidden = !ticket;
  if (!ticket) return target.replaceChildren();
  const image = node("img", undefined, "counter-qr");
  image.src =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(ticket.qrSvg);
  image.alt = `Código QR del boleto ${ticket.code}`;
  image.width = 160;
  image.height = 160;
  const data = node("div");
  data.append(
    node("p", "Boleto de venta a bordo", "eyebrow"),
    node(
      "p",
      `Pasajero: ${ticket.passenger?.displayName ?? "Pasajero a bordo"}`,
    ),
    node(
      "p",
      `Asiento ${ticket.seatLabel} · ${formatCents(ticket.totalPriceCents)}`,
    ),
    node("p", `Código: ${ticket.code}`, "counter-code"),
  );
  const card = node("article", undefined, "counter-ticket");
  card.append(data, image);
  target.replaceChildren(card);
}

const view = {
  render(state) {
    find("#onboard-status").textContent = state.message;
    find("#onboard-form").hidden = state.mode !== "ready";
    renderSegments(state);
    find("#onboard-segment").disabled = state.busy || Boolean(state.review);
    renderSeats(state);
    const review = find("#onboard-review");
    review.hidden = !state.review;
    if (state.review)
      find("#onboard-total").textContent =
        `Asiento ${state.review.seatLabel} · ${formatCents(state.review.totalCents)}`;
    find("#onboard-confirm").disabled = state.busy;
    find("#onboard-cancel").disabled = state.busy;
    renderTicket(state.ticket);
  },
};

const tripId = new URLSearchParams(location.search).get("tripId");
const controller = createOnboardSaleController({
  api: createOnboardSaleApi({ client: createApiClient(), fetchImpl: fetch }),
  view,
  tripId,
  newId: () => crypto.randomUUID(),
});
find("#onboard-segment").addEventListener("change", (event) => {
  if (event.target.value !== "")
    controller.selectSegment(Number(event.target.value));
});
find("#onboard-seats").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-seat-id]");
  if (button) controller.quote(button.dataset.seatId);
});
find("#onboard-confirm").addEventListener("click", () => controller.confirm());
find("#onboard-cancel").addEventListener("click", () => controller.cancel());
find("#onboard-print").addEventListener("click", () =>
  document.defaultView.print(),
);
controller.start();

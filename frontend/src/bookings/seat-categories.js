// CRF-000022 (C-22): categoría de cada asiento al vender (venta en línea y boletería).
// La categoría es el tipo configurado por la cooperativa (C-07); nunca depende solo del color.
import { displayType } from "../fleet/seat-types.js";
import { seatName } from "./seat-map.js";

const HEX_COLOR = /^#[0-9a-f]{6}$/iu;

/** Tipo efectivo del asiento: `{ name, color|null, vip }`, o null si no tiene categoría. */
export function seatCategory(seat) {
  if (!seat || seat.category === "ACCESSIBLE") return null;
  const type = displayType(seat);
  if (!type || typeof type.name !== "string" || !type.name.trim()) return null;
  return Object.freeze({
    name: type.name.trim(),
    color: HEX_COLOR.test(type.color ?? "") ? type.color : null,
    vip: (type.pricingCategory ?? seat.category) === "VIP",
  });
}

/** Una entrada por tipo distinto, en el orden en que aparece en el mapa. */
export function categoryLegend(seats) {
  const entries = new Map();
  for (const seat of seats ?? []) {
    const category = seatCategory(seat);
    if (!category) continue;
    const key = `${category.name.toLowerCase()}|${category.color ?? ""}`;
    if (!entries.has(key)) entries.set(key, category);
  }
  return [...entries.values()];
}

/** «Asiento 5 · VIP Plus»: nombre del asiento con su categoría. */
export function seatWithCategory(seat) {
  const category = seatCategory(seat);
  const name =
    seat?.category === "ACCESSIBLE" ? seatName(seat) : `Asiento ${seat.label}`;
  return category ? `${name} · ${category.name}` : name;
}

/** Resumen de los asientos elegidos con su categoría, en el orden de elección. */
export function selectionSummary(seats, selectedIds) {
  const chosen = [...selectedIds]
    .map((id) => seats.find((seat) => seat.seatId === id))
    .filter(Boolean);
  if (!chosen.length) return "Aún no has elegido un asiento.";
  return `Elegidos: ${chosen.map(seatWithCategory).join(", ")}.`;
}

/** Aplica al botón del asiento la franja de color de su categoría. */
export function paintSeatCategory(button, seat) {
  const category = seatCategory(seat);
  if (!category) return;
  button.dataset.seatType = category.name;
  if (category.color)
    button.style.setProperty("--seat-type-color", category.color);
}

/** Dibuja la leyenda de categorías en `container` (vacía si el viaje no tiene tipos). */
export function renderCategoryLegend(container, seats) {
  const doc = container.ownerDocument;
  const legend = categoryLegend(seats);
  container.replaceChildren();
  container.hidden = legend.length === 0;
  for (const category of legend) {
    const item = doc.createElement("span");
    item.className = "seat-category-item";
    item.setAttribute("role", "listitem");
    const swatch = doc.createElement("span");
    swatch.className = "seat-type-swatch";
    swatch.setAttribute("aria-hidden", "true");
    if (category.color) swatch.style.backgroundColor = category.color;
    item.append(
      swatch,
      doc.createTextNode(
        category.vip ? `${category.name} (tarifa VIP)` : category.name,
      ),
    );
    container.append(item);
  }
}

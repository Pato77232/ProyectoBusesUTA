export function typeLabel(type) {
  return `${type.name} · tarifa ${type.pricingCategory === "VIP" ? "VIP (recargo vigente)" : "Normal"}`;
}
export function assignmentData(selects, accessible) {
  const excluded = new Set(accessible);
  return [...selects]
    .filter((select) => !excluded.has(select.dataset.seatKey))
    .map((select) => ({
      layoutSeatKey: select.dataset.seatKey,
      seatTypeId: select.value,
    }));
}
export function displayType(seat) {
  if (seat.seatType) return seat.seatType;
  if (seat.category === "VIP") return { name: "VIP", color: "#7C3AED" };
  if (seat.category === "NORMAL") return { name: "Normal", color: "#2563EB" };
  return null;
}

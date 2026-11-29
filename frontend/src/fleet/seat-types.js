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

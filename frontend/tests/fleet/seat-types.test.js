import test from "node:test";
import assert from "node:assert/strict";
import {
  typeLabel,
  assignmentData,
  displayType,
} from "../../src/fleet/seat-types.js";
test("selección accesible se excluye del tipo ordinario sin perder los no ofrecidos", () => {
  assert.deepEqual(
    assignmentData(
      [
        { dataset: { seatKey: "a" }, value: "tipo-1" },
        { dataset: { seatKey: "b" }, value: "tipo-2" },
      ],
      ["b"],
    ),
    [{ layoutSeatKey: "a", seatTypeId: "tipo-1" }],
  );
});
test("etiqueta hace visible el tratamiento tarifario y conserva el nombre", () => {
  assert.equal(
    typeLabel({ name: "Ejecutivo", pricingCategory: "VIP" }),
    "Ejecutivo · tarifa VIP (recargo vigente)",
  );
});
test("venta usa descriptor congelado y fallback legado independiente del catálogo", () => {
  const type = { name: "Ejecutivo", color: "#123456" };
  assert.equal(displayType({ seatType: type, category: "VIP" }), type);
  assert.deepEqual(displayType({ category: "VIP" }), {
    name: "VIP",
    color: "#7C3AED",
  });
  assert.equal(displayType({ category: "ACCESSIBLE" }), null);
});

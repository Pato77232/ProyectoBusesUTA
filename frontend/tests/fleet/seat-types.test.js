import test from "node:test";
import assert from "node:assert/strict";
import {
  typeLabel,
  assignmentData,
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

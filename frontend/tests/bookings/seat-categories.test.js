// CRF-000022 (C-22): categoría de los asientos al vender.
import test from "node:test";
import assert from "node:assert/strict";
import {
  categoryLegend,
  seatCategory,
  seatWithCategory,
  selectionSummary,
} from "../../src/bookings/seat-categories.js";

const vipPlus = { name: "VIP Plus", color: "#7C3AED", pricingCategory: "VIP" };
const normal = { name: "Normal", color: "#2563EB", pricingCategory: "NORMAL" };
const seats = [
  { seatId: "a", label: 1, category: "NORMAL", seatType: normal },
  { seatId: "b", label: 2, category: "VIP", seatType: vipPlus },
  { seatId: "c", label: 3, category: "VIP", seatType: vipPlus },
  { seatId: "d", label: 4, category: "NORMAL", seatType: normal },
  { seatId: "x", category: "ACCESSIBLE" },
];

test("la categoría es el tipo configurado y marca la tarifa VIP", () => {
  assert.deepEqual(seatCategory(seats[1]), {
    name: "VIP Plus",
    color: "#7C3AED",
    vip: true,
  });
  assert.deepEqual(seatCategory(seats[0]), {
    name: "Normal",
    color: "#2563EB",
    vip: false,
  });
});

test("sin tipo usa el equivalente de su categoría tarifaria", () => {
  assert.deepEqual(seatCategory({ label: 5, category: "VIP" }), {
    name: "VIP",
    color: "#7C3AED",
    vip: true,
  });
});

test("un color inválido conserva el nombre sin color", () => {
  const seat = {
    category: "NORMAL",
    seatType: { ...normal, color: "red; background:url(x)" },
  };
  assert.deepEqual(seatCategory(seat), {
    name: "Normal",
    color: null,
    vip: false,
  });
});

test("los espacios accesibles no tienen categoría ni entran en la leyenda", () => {
  assert.equal(seatCategory(seats[4]), null);
  assert.deepEqual(
    categoryLegend(seats).map((entry) => entry.name),
    ["Normal", "VIP Plus"],
  );
});

test("la leyenda distingue tipos con el mismo nombre y distinto color", () => {
  const other = { ...seats[3], seatType: { ...normal, color: "#16A34A" } };
  assert.equal(categoryLegend([...seats, other]).length, 3);
  assert.deepEqual(categoryLegend([]), []);
});

test("el asiento elegido se muestra con su categoría", () => {
  assert.equal(seatWithCategory(seats[1]), "Asiento 2 · VIP Plus");
  assert.equal(
    selectionSummary(seats, ["c", "a"]),
    "Elegidos: Asiento 3 · VIP Plus, Asiento 1 · Normal.",
  );
  assert.equal(selectionSummary(seats, []), "Aún no has elegido un asiento.");
});

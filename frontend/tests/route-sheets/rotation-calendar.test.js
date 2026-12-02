import test from "node:test";
import assert from "node:assert/strict";
import { buildRotationCalendar } from "../../src/route-sheets/rotation-calendar.js";

const buses = [5, 2, 4, 3, 1].map((unitNumber) => ({
  unitNumber,
  id: String(unitNumber),
}));
const frequencies = ["08:00", "06:00", "10:00"].map((departureTime) => ({
  id: departureTime,
  origin: "Ambato",
  destination: "Quito",
  departureTime,
}));
const cycleStartDate = "2030-12-30";

test("cinco buses cubren tres frecuencias y dos descansos por día sin repetir fila", () => {
  const result = buildRotationCalendar({ buses, frequencies, cycleStartDate });
  assert.deepEqual(result.days, [
    "2030-12-30", "2030-12-31", "2031-01-01", "2031-01-02", "2031-01-03",
  ]);
  assert.deepEqual(result.rows.map(({ label }) => label), [
    "Ambato → Quito · 06:00",
    "Ambato → Quito · 08:00",
    "Ambato → Quito · 10:00",
    "Descanso 1 · día completo",
    "Descanso 2 · día completo",
  ]);
  assert.deepEqual(result.rows.map((row) => row.buses[0]), [1, 2, 3, 4, 5]);
  assert.deepEqual(result.rows.map((row) => row.buses[1]), [5, 1, 2, 3, 4]);
  for (const row of result.rows) assert.equal(new Set(row.buses).size, 5);
  for (const day of result.days.keys())
    assert.equal(new Set(result.rows.map((row) => row.buses[day])).size, 5);
  assert.deepEqual(
    buildRotationCalendar({
      buses: [...buses].reverse(),
      frequencies: [...frequencies].reverse(),
      cycleStartDate,
    }),
    result,
  );
});

test("el calendario requiere dos descansos y al menos una frecuencia", () => {
  for (const input of [
    { buses: buses.slice(0, 4), frequencies, cycleStartDate },
    { buses, frequencies: [], cycleStartDate },
    { buses, frequencies, cycleStartDate: "2030-02-30" },
  ]) {
    const result = buildRotationCalendar(input);
    assert.ok(result.message);
    assert.equal(result.rows, undefined);
  }
});

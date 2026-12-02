import test from "node:test";
import assert from "node:assert/strict";
import { swapCalendarBus } from "../../src/route-sheets/calendar-cell-swap.js";

const calendar = {
  rows: [
    { label: "Ambato → Quito · 07:00", busIds: [1, 3, 2] },
    { label: "Descanso 1", busIds: [2, 1, 3] },
    { label: "Descanso 2", busIds: [3, 2, 1] },
  ],
};

test("al elegir un bus en descanso intercambia ambas celdas del mismo día", () => {
  const result = swapCalendarBus(calendar, { row: 0, day: 0, unit: 2 });
  assert.deepEqual(result.rows.map(({ busIds }) => busIds), [
    [2, 3, 2],
    [1, 1, 3],
    [3, 2, 1],
  ]);
  assert.equal(new Set(result.rows.map(({ busIds }) => busIds[0])).size, 3);
  assert.deepEqual(calendar.rows[0].busIds, [1, 3, 2]);
});

test("mantiene el calendario al elegir la misma unidad", () => {
  assert.equal(swapCalendarBus(calendar, { row: 0, day: 1, unit: 3 }), calendar);
});

test("rechaza una unidad ajena al día, una asignación ambigua y una celda inválida", () => {
  assert.throws(() => swapCalendarBus(calendar, { row: 0, day: 0, unit: 4 }), RangeError);
  assert.throws(() => swapCalendarBus(calendar, { row: 0, day: 3, unit: 1 }), RangeError);
  const ambiguous = {
    ...calendar,
    rows: [...calendar.rows, { label: "Duplicada", busIds: [2, 3, 1] }],
  };
  assert.throws(() => swapCalendarBus(ambiguous, { row: 0, day: 0, unit: 2 }), RangeError);
});

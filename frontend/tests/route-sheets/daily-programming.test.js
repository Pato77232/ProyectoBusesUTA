import test from "node:test";
import assert from "node:assert/strict";
import {
  createDailyProgramming,
  dailyCalendar,
} from "../../src/route-sheets/daily-programming.js";
import { buildRotationCalendar } from "../../src/route-sheets/rotation-calendar.js";
const buses = Array.from({ length: 4 }, (_, i) => ({
  id: `b${i + 1}`,
  unitNumber: i + 1,
  status: "ACTIVE",
}));
const frequencies = ["07:00", "13:00"].map((departureTime, i) => ({
  id: `f${i + 1}`,
  origin: "Ambato",
  destination: "Quito",
  departureTime,
  status: "ACTIVE",
  schedule: {
    points: [
      { position: 0, departureMinutes: i ? 780 : 420 },
      { position: 1, arrivalMinutes: i ? 960 : 600 },
    ],
  },
}));
const context = { sheet: { routeDate: "2026-12-01" }, buses, frequencies };
test("el calendario reproduce la imagen de David", () => {
  let id = 0;
  const model = createDailyProgramming(context, () => String(++id));
  assert.deepEqual(
    dailyCalendar(model, context).rows.map((r) => r.buses),
    [
      [1, 4, 3, 2],
      [2, 1, 4, 3],
      [3, 2, 1, 4],
      [4, 3, 2, 1],
    ],
  );
  assert.equal(model.requiredServices.length, 8);
  assert.equal(model.agendas.flatMap((a) => a.blocks).length, 8);
});
test("cuatro frecuencias requieren seis buses y el exceso agrega descansos", () => {
  const fs = Array.from({ length: 4 }, (_, i) => ({
    ...frequencies[0],
    id: `f${i}`,
  }));
  for (const [count, rest] of [
    [5, null],
    [6, 2],
    [8, 4],
  ]) {
    const bs = Array.from({ length: count }, (_, i) => ({
      id: String(i),
      unitNumber: i + 1,
    }));
    const result = buildRotationCalendar({
      buses: bs,
      frequencies: fs,
      cycleStartDate: "2026-12-01",
    });
    if (rest === null) assert.match(result.message, /Faltan 1 buses activos/);
    else {
      assert.equal(result.rows.length, count);
      assert.equal(
        result.rows.filter((r) => r.label.startsWith("Descanso")).length,
        rest,
      );
    }
  }
});
test("sin frecuencias o sin horarios no inventa un calendario", () => {
  assert.throws(
    () => createDailyProgramming({ ...context, frequencies: [] }, () => ""),
    /no tiene frecuencias/,
  );
  assert.throws(
    () =>
      createDailyProgramming(
        {
          ...context,
          frequencies: frequencies.map((f) => ({ ...f, schedule: null })),
        },
        () => "",
      ),
    /horarios/,
  );
});

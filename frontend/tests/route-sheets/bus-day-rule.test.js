import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  BUS_DAY_RULE,
  UNCOVERED_POSITION,
  assertOneUnitPerDay,
  describeCalendarSwap,
  swapCalendarBus,
} from "../../src/route-sheets/calendar-cell-swap.js";
import {
  createDailyProgramming,
  dailyCalendar,
} from "../../src/route-sheets/daily-programming.js";
import { programmingBody } from "../../src/route-sheets/editor-model.js";

// CRF-000043 (C-05): una frecuencia por bus y día en el calendario de la hoja.
const buses = Array.from({ length: 4 }, (_, i) => ({
  id: `b${i + 1}`,
  unitNumber: i + 1,
  status: "ACTIVE",
}));
const frequency = (id, departureTime, departureMinutes, arrivalMinutes) => ({
  id,
  origin: "Ambato",
  destination: "Quito",
  departureTime,
  status: "ACTIVE",
  schedule: {
    points: [
      { position: 0, departureMinutes },
      { position: 1, arrivalMinutes },
    ],
  },
});
// El modelo del editor guarda horas locales de Ecuador sin zona: «AAAA-MM-DDTHH:MM».
const localDate = (local) => local.slice(0, 10);

function calendarWith(frequencies) {
  const context = {
    sheet: { routeDate: "2026-12-01" },
    buses,
    frequencies,
  };
  const model = createDailyProgramming(context, randomUUID);
  return { context, model, view: dailyCalendar(model, context) };
}

test("criterio 1: el calendario generado asigna a cada bus una sola frecuencia o descanso por día", () => {
  const { model, view } = calendarWith([
    frequency("f1", "07:00", 420, 600),
    frequency("f2", "13:00", 780, 960),
  ]);
  assert.doesNotThrow(() => assertOneUnitPerDay(model.rotationCalendar));
  for (const agenda of model.agendas) {
    const days = agenda.activities.map(({ departureAt }) =>
      localDate(departureAt),
    );
    assert.equal(new Set(days).size, days.length, agenda.busId);
  }
  assert.equal(view.days.length, 4);
});

test("criterio 1: una unidad en dos celdas del mismo día se rechaza con el motivo", () => {
  const broken = {
    rows: [{ busIds: ["b1", "b2"] }, { busIds: ["b1", "b1"] }],
  };
  assert.throws(
    () => assertOneUnitPerDay(broken),
    (error) =>
      error instanceof RangeError && error.message.startsWith(BUS_DAY_RULE),
  );
});

test("criterio 2: una salida nocturna aparece en la columna de su fecha de salida", () => {
  const { model, view } = calendarWith([
    frequency("f1", "07:00", 420, 600),
    frequency("night", "23:00", 1380, 1560),
  ]);
  const row = model.rotationCalendar.rows.findIndex(
    (r) => r.frequencyId === "night",
  );
  for (const [day, busId] of model.rotationCalendar.rows[
    row
  ].busIds.entries()) {
    const service = model.agendas
      .find((agenda) => agenda.busId === busId)
      .activities.find((activity) => activity.frequencyId === "night");
    assert.equal(localDate(service.departureAt), view.days[day]);
    assert.ok(
      localDate(service.arrivalAt) > view.days[day],
      "llega al día siguiente",
    );
  }
});

test("criterios 3 y 4: intercambiar dos unidades del mismo día vuelve a cumplir la regla y lo explica", () => {
  const { model, view } = calendarWith([
    frequency("f1", "07:00", 420, 600),
    frequency("f2", "13:00", 780, 960),
  ]);
  const unit = model.rotationCalendar.rows[2].busIds[0];
  const swapped = swapCalendarBus(model.rotationCalendar, {
    row: 0,
    day: 0,
    unit,
  });
  assert.equal(swapped.rows[0].busIds[0], unit);
  assert.equal(
    swapped.rows[2].busIds[0],
    model.rotationCalendar.rows[0].busIds[0],
  );
  assert.doesNotThrow(() => assertOneUnitPerDay(swapped));
  assert.deepEqual(
    swapped.rows.map((r) => r.busIds.slice(1)),
    model.rotationCalendar.rows.map((r) => r.busIds.slice(1)),
    "los demás días no cambian",
  );
  const message = describeCalendarSwap(view, { row: 0, day: 0, unit });
  assert.match(
    message,
    /^Intercambio del 2026-12-01: la unidad 3 pasa a «Ambato → Quito · 07:00» y la unidad 1 a «Descanso 1 · día completo»\./,
  );
  assert.ok(message.includes(BUS_DAY_RULE));
});

test("criterio 4: un intercambio sobre un calendario ya inválido no se acepta", () => {
  const broken = {
    rows: [
      { busIds: ["b1", "b2"] },
      { busIds: ["b2", "b2"] },
      { busIds: ["b3", "b3"] },
    ],
  };
  assert.throws(
    () => swapCalendarBus(broken, { row: 0, day: 0, unit: "b2" }),
    (error) => error.message.startsWith(BUS_DAY_RULE),
  );
});

test("CRF-000071 (excepción del CCC): un intercambio suelto con reserva se guarda; la regla por día se mantiene", () => {
  const uuidBuses = Array.from({ length: 4 }, (_, i) => ({
    id: randomUUID(),
    unitNumber: i + 1,
    status: "ACTIVE",
  }));
  const uuidFrequencies = [
    frequency(randomUUID(), "07:00", 420, 600),
    frequency(randomUUID(), "13:00", 780, 960),
  ].map((f) => ({ ...f, stops: [], antResolutionNumber: "ANT-QA" }));
  const context = {
    sheet: { routeDate: "2026-12-01" },
    buses: uuidBuses,
    frequencies: uuidFrequencies,
    programming: { revision: 0 },
  };
  const model = createDailyProgramming(context, randomUUID);
  const unit = model.rotationCalendar.rows[2].busIds[0];
  const single = swapCalendarBus(model.rotationCalendar, {
    row: 0,
    day: 0,
    unit,
  });
  // Un intercambio suelto ya no se rechaza por repetir fila: el guardado lo acepta.
  assert.doesNotThrow(() =>
    programmingBody({ ...model, rotationCalendar: single }, context),
  );
  // La regla por día sigue en pie: un bus nunca ocupa dos posiciones el mismo día.
  for (let day = 0; day < single.rows[0].busIds.length; day++)
    assert.equal(
      new Set(single.rows.map((r) => r.busIds[day])).size,
      single.rows.length,
    );
});

test("tras cualquier intercambio no queda ninguna posición sin cubrir", () => {
  for (const rows of [
    [{ busIds: ["b1", null] }, { busIds: ["b2", "b1"] }],
    [{ busIds: ["b1", ""] }, { busIds: ["b2", "b1"] }],
    [{ busIds: ["b1"] }, { busIds: ["b2", "b1"] }],
  ])
    assert.throws(
      () => assertOneUnitPerDay({ rows }),
      (error) => error.message === UNCOVERED_POSITION,
    );
  const { model } = calendarWith([
    frequency("f1", "07:00", 420, 600),
    frequency("f2", "13:00", 780, 960),
  ]);
  let calendar = model.rotationCalendar;
  for (let day = 0; day < 4; day++)
    for (let row = 0; row < 4; row++) {
      calendar = swapCalendarBus(calendar, {
        row,
        day,
        unit: calendar.rows[(row + 1) % 4].busIds[day],
      });
      assert.doesNotThrow(() => assertOneUnitPerDay(calendar));
    }
});

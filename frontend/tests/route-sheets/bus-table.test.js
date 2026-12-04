import test from "node:test";
import assert from "node:assert/strict";
import { busTable } from "../../src/route-sheets/bus-table.js";

const id = (number) =>
  `10000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const context = {
  buses: [
    { id: id(1), unitNumber: 1 },
    { id: id(2), unitNumber: 2 },
    { id: id(3), unitNumber: 3 },
    { id: id(4), unitNumber: 4 },
  ],
  frequencies: [
    {
      id: id(10),
      origin: "Ambato",
      destination: "Quito",
      departureTime: "06:00",
    },
  ],
};

// Dos días; bus 1 cubre el día 1, bus 2 cubre el día 2, buses 3 y 4 no cubren nada.
function model(extra = {}) {
  return {
    cycleStartDate: "2030-01-01",
    cycleLengthDays: "2",
    agendas: [
      {
        busId: id(1),
        activities: [
          {
            kind: "SERVICE",
            frequencyId: id(10),
            departureAt: "2030-01-01T06:00:00.000",
          },
        ],
      },
      {
        busId: id(2),
        activities: [
          {
            kind: "SERVICE",
            frequencyId: id(10),
            departureAt: "2030-01-02T06:00",
          },
        ],
      },
      { busId: id(3), activities: [] },
      { busId: id(4), activities: [] },
    ],
    ...extra,
  };
}

test("una fila por bus con columnas por día; servicio con ruta y hora, descanso sin servicio", () => {
  const table = busTable(context, model());
  assert.deepEqual(table.days, ["2030-01-01", "2030-01-02"]);
  assert.equal(table.rows.length, 4);
  const first = table.rows.find((row) => row.unit === 1);
  assert.deepEqual(first.cells[0], {
    kind: "service",
    label: "Ambato → Quito · 06:00",
  });
  assert.deepEqual(first.cells[1], { kind: "rest", label: "Descanso" });
});

test("los buses que más cubren van arriba; la reserva se cuenta por día", () => {
  const table = busTable(context, model());
  assert.deepEqual(table.reservePerDay, [3, 3]);
  assert.equal(table.reserveCount, 3);
  assert.equal(table.warning, null);
  assert.equal(table.rows.at(-1).serviceDays, 0);
});

test("avisa cuando hay menos de dos buses de reserva cada día", () => {
  const table = busTable(
    { ...context, buses: context.buses.slice(0, 2) },
    model({ agendas: model().agendas.slice(0, 2) }),
  );
  assert.deepEqual(table.reservePerDay, [1, 1]);
  assert.match(table.warning, /Faltan 1 bus/);
});

test("sin agendas o sin fecha válida no hay tabla", () => {
  assert.equal(
    busTable(context, {
      agendas: [],
      cycleStartDate: "2030-01-01",
      cycleLengthDays: "2",
    }),
    null,
  );
  assert.equal(busTable(context, model({ cycleStartDate: "" })), null);
  assert.equal(busTable(context, model({ cycleLengthDays: "0" })), null);
});

test("sin frecuencia conocida muestra solo la hora", () => {
  const table = busTable({ ...context, frequencies: [] }, model());
  assert.equal(
    table.rows.find((row) => row.unit === 1).cells[0].label,
    "06:00",
  );
});

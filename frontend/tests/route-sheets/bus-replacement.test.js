import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReplacementBody,
  describeReplacement,
  readBuses,
} from "../../src/route-sheets/bus-replacement.js";

const broken = "aa000001-0000-4000-8000-000000000001";
const spare = "aa000001-0000-4000-8000-000000000002";
const values = (overrides = {}) => ({
  fromBusId: broken,
  toBusId: spare,
  from: "2030-01-01T08:00",
  reason: "  Falla de motor  ",
  ...overrides,
});

test("arma la solicitud con la hora de Ecuador y el motivo limpio", () => {
  assert.deepEqual(buildReplacementBody(values()), {
    body: {
      fromBusId: broken,
      toBusId: spare,
      effectiveFrom: "2030-01-01T08:00:00-05:00",
      reason: "Falla de motor",
    },
  });
});

test("señala el campo que falta o no es válido", () => {
  const cases = [
    [{ fromBusId: "" }, "fromBusId"],
    [{ toBusId: "" }, "toBusId"],
    [{ toBusId: broken }, "toBusId"],
    [{ from: "" }, "from"],
    [{ reason: "   " }, "reason"],
    [{ reason: "x".repeat(501) }, "reason"],
  ];
  for (const [overrides, field] of cases) {
    const result = buildReplacementBody(values(overrides));
    assert.equal(result.field, field);
    assert.equal(typeof result.error, "string");
    assert.equal(result.body, undefined);
  }
});

test("lista solo buses válidos ordenados por unidad", () => {
  const buses = readBuses({
    buses: [
      { id: spare, plate: "TBM-0022", unitNumber: 2 },
      { id: "otro", plate: "X", unitNumber: 3 },
      { id: broken, plate: "TBM-0021", unitNumber: 1 },
    ],
  });
  assert.deepEqual(
    buses.map((bus) => bus.unitNumber),
    [1, 2],
  );
  assert.deepEqual(readBuses({}), []);
});

test("resume las salidas reemplazadas en hora local", () => {
  const text = describeReplacement(
    {
      fromBusId: broken,
      toBusId: spare,
      affectedTrips: [
        { tripId: "t1", departureAt: "2030-01-01T13:15:00.000Z" },
        { tripId: "t2", departureAt: "2030-01-01T15:15:00.000Z" },
      ],
    },
    [
      { id: broken, plate: "TBM-0021", unitNumber: 1 },
      { id: spare, plate: "TBM-0022", unitNumber: 2 },
    ],
  );
  assert.match(
    text,
    /2 salidas pasaron de Unidad 1 · TBM-0021 a Unidad 2 · TBM-0022/,
  );
  assert.match(text, /01\/01 08:15, 01\/01 10:15/);
});

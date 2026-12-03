// CRF-000030 T1c: el administrador asigna choferes a los viajes de una hoja publicada.
import test from "node:test";
import assert from "node:assert/strict";
import { createTripDriversController } from "../../src/route-sheets/trip-drivers-controller.js";

const SHEET_ID = "33333333-3333-4333-8333-333333333333";
const TRIP_ID = "11111111-1111-4111-8111-111111111111";
const DRIVER_ID = "22222222-2222-4222-8222-222222222222";
const assignments = {
  trips: [{ id: TRIP_ID, status: "SCHEDULED", driverId: null }],
  drivers: [{ id: DRIVER_ID, email: "chofer@example.ec" }],
};

function setup({ role = "COOPERATIVE_ADMIN", routeSheetId = SHEET_ID } = {}) {
  const calls = [];
  const renders = [];
  const client = {
    async request(path, options) {
      calls.push([path, options?.method ?? "GET", options?.data]);
      if (path === "/api/v1/auth/me") return { user: { role } };
      return assignments;
    },
  };
  const controller = createTripDriversController({
    client,
    view: { render: (state) => renders.push(state) },
    routeSheetId,
  });
  return { calls, renders, controller };
}

test("carga los viajes y los choferes de la hoja", async () => {
  const { calls, renders, controller } = setup();
  await controller.start();
  assert.deepEqual(calls.at(-1), [
    `/api/v1/route-sheets/${SHEET_ID}/drivers`,
    "GET",
    undefined,
  ]);
  assert.equal(renders.at(-1).mode, "ready");
  assert.equal(renders.at(-1).drivers.length, 1);
});

test("asigna con PUT y retira con DELETE", async () => {
  const { calls, controller } = setup();
  await controller.start();
  const path = `/api/v1/route-sheets/${SHEET_ID}/trips/${TRIP_ID}/driver`;
  await controller.assign(TRIP_ID, DRIVER_ID);
  assert(
    calls.some(
      (c) => c[0] === path && c[1] === "PUT" && c[2].driverId === DRIVER_ID,
    ),
  );
  await controller.assign(TRIP_ID, "");
  assert(calls.some((c) => c[0] === path && c[1] === "DELETE"));
});

test("el oficinista no puede asignar choferes", async () => {
  const { calls, renders, controller } = setup({ role: "CLERK" });
  await controller.start();
  await controller.assign(TRIP_ID, DRIVER_ID);
  assert.deepEqual(
    calls.map(([path]) => path),
    ["/api/v1/auth/me"],
  );
  assert.equal(renders.at(-1).mode, "forbidden");
});

test("sin hoja válida no consulta el servidor", async () => {
  const { calls, renders, controller } = setup({ routeSheetId: "x" });
  await controller.start();
  assert.deepEqual(calls, []);
  assert.equal(renders.at(-1).mode, "invalid");
});

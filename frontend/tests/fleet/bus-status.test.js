// FLEET-11 (CRF-000001): estado de los buses en la flota.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  busStatus,
  isKnownStatus,
  nextStatus,
  statusChange,
  statusErrorMessage,
  statusLabel,
} from "../../src/fleet/bus-status.js";
import { createBusInventoryController } from "../../src/fleet/bus-inventory-controller.js";

const BUS = {
  id: "33333333-3333-4333-8333-333333333333",
  plate: "TBM-0013",
  unitNumber: 7,
  busGroupId: "44444444-4444-4444-8444-444444444444",
  busGroupName: "Rutas largas",
  capacity: 42,
  photoCount: 1,
  status: "ACTIVE",
};
const ADMIN = {
  id: "11111111-1111-4111-8111-111111111111",
  role: "COOPERATIVE_ADMIN",
  cooperative_id: "22222222-2222-4222-8222-222222222222",
};
const failure = (status, code) =>
  Object.assign(new Error(code), { status, code });

test("el estado se muestra en español y alterna entre activo e inactivo", () => {
  assert.equal(busStatus({ status: "INACTIVE" }), "INACTIVE");
  assert.equal(busStatus({}), "ACTIVE");
  assert.equal(statusLabel("ACTIVE"), "Activo");
  assert.equal(statusLabel("INACTIVE"), "Inactivo");
  assert.equal(nextStatus("ACTIVE"), "INACTIVE");
  assert.equal(nextStatus("INACTIVE"), "ACTIVE");
  assert.equal(isKnownStatus(undefined), true);
  assert.equal(isKnownStatus("RETIRED"), false);
});

test("la confirmación de inactivar avisa que se conservan viajes y boletos", () => {
  const texts = statusChange(BUS, "INACTIVE");
  assert.equal(texts.action, "Inactivar");
  assert.equal(texts.question, "¿Inactivar la unidad 7 (TBM-0013)?");
  assert.match(texts.detail, /boletos vendidos se conservan/);
  assert.equal(statusChange(BUS, "ACTIVE").done, "La unidad 7 quedó activa.");
});

test("los errores del cambio de estado se explican sin detalles técnicos", () => {
  assert.match(statusErrorMessage(failure(404, "BUS_NOT_FOUND")), /ya no está disponible/);
  assert.match(statusErrorMessage(failure(400, "BUS_STATUS_INVALID")), /no es válido/);
  assert.match(statusErrorMessage(new TypeError("fetch failed")), /Comprueba la conexión/);
});

function inventory(replies) {
  const calls = [];
  const events = [];
  const client = {
    async request(path, options = {}) {
      const key = `${options.method ?? "GET"} ${path}`;
      calls.push({ key, data: options.data });
      const reply = replies[key];
      if (!reply) throw new Error(`sin respuesta para ${key}`);
      return reply();
    },
  };
  const record =
    (name) =>
    (...args) =>
      events.push([name, ...args]);
  const view = Object.fromEntries(
    [
      "loading",
      "filters",
      "showList",
      "showDetails",
      "signedOut",
      "blocked",
      "notFound",
      "failed",
      "notice",
      "statusFailed",
    ].map((name) => [name, record(name)]),
  );
  const controller = createBusInventoryController({
    client,
    view,
    location: { search: "" },
  });
  return { controller, calls, events };
}

test("inactivar envía PATCH con el estado, refresca el inventario y avisa", async () => {
  let listed = BUS;
  const { controller, calls, events } = inventory({
    "GET /api/v1/auth/me": () => ({ user: ADMIN }),
    "GET /api/v1/buses": () => ({ buses: [listed] }),
    [`PATCH /api/v1/buses/${BUS.id}/status`]: () => {
      listed = { ...BUS, status: "INACTIVE" };
      return { bus: { id: BUS.id, status: "INACTIVE" } };
    },
  });

  await controller.changeStatus(BUS, "INACTIVE");

  const patch = calls.find((c) => c.key.startsWith("PATCH"));
  assert.deepEqual(patch.data, { status: "INACTIVE" });
  assert.deepEqual(events.at(-2), ["showList", [{ ...BUS, status: "INACTIVE" }]]);
  assert.deepEqual(events.at(-1), ["notice", "La unidad 7 quedó inactiva."]);
});

test("un fallo del cambio conserva el inventario y explica el error", async () => {
  const { controller, events } = inventory({
    [`PATCH /api/v1/buses/${BUS.id}/status`]: () => {
      throw failure(404, "BUS_NOT_FOUND");
    },
  });

  await controller.changeStatus(BUS, "INACTIVE");

  assert.equal(events.length, 1);
  assert.equal(events[0][0], "statusFailed");
  assert.match(events[0][1], /ya no está disponible/);
});

test("una sesión vencida durante el cambio pide iniciar sesión", async () => {
  const { controller, events } = inventory({
    [`PATCH /api/v1/buses/${BUS.id}/status`]: () => {
      throw failure(401, "UNAUTHENTICATED");
    },
  });

  await controller.changeStatus(BUS, "INACTIVE");

  assert.equal(events[0][0], "signedOut");
});

test("un estado desconocido no se envía al servidor", async () => {
  const { controller, calls } = inventory({});
  await controller.changeStatus(BUS, "RETIRED");
  assert.equal(calls.length, 0);
});

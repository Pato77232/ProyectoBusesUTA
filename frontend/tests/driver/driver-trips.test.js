// CRF-000030 T2/T3: panel del chofer con sus viajes, inicio y fin.
import test from "node:test";
import assert from "node:assert/strict";
import {
  START_WINDOW_MINUTES,
  readTrips,
  statusLabel,
  tripAction,
} from "../../src/driver/driver-trips-model.js";
import { createDriverTripsController } from "../../src/driver/driver-trips-controller.js";

const TRIP_ID = "11111111-1111-4111-8111-111111111111";
const trip = (overrides = {}) => ({
  id: TRIP_ID,
  origin: "Ambato",
  destination: "Quito",
  plate: "TBM-0021",
  departureAt: "2030-01-01T12:00:00.000Z",
  arrivalAt: "2030-01-01T14:00:00.000Z",
  status: "SCHEDULED",
  ...overrides,
});
const at = (iso) => new Date(iso);

test("la ventana de inicio abre una hora antes de la salida y cierra en la llegada", () => {
  assert.equal(START_WINDOW_MINUTES, 60);
  assert.equal(tripAction(trip(), at("2030-01-01T10:59:00.000Z")).action, null);
  assert.equal(
    tripAction(trip(), at("2030-01-01T11:00:00.000Z")).action,
    "start",
  );
  assert.equal(tripAction(trip(), at("2030-01-01T14:00:00.000Z")).action, null);
  assert.equal(
    tripAction(trip({ status: "IN_PROGRESS" }), at("2030-01-02T00:00:00.000Z"))
      .action,
    "finish",
  );
  assert.equal(tripAction(trip({ status: "FINISHED" })).action, null);
});

test("muestra el estado en español y rechaza respuestas inválidas", () => {
  assert.equal(statusLabel("IN_PROGRESS"), "En curso");
  assert.throws(() => readTrips({ trips: [trip({ id: "x" })] }));
  assert.throws(() => readTrips({ trips: [trip({ status: "OTRO" })] }));
  assert.throws(() => readTrips({}));
});

function setup({
  role = "DRIVER",
  trips = [trip()],
  now = "2030-01-01T11:30:00.000Z",
  fail,
} = {}) {
  const calls = [];
  const renders = [];
  const client = {
    async request(path, options) {
      calls.push([path, options?.method ?? "GET"]);
      if (path === "/api/v1/auth/me") return { user: { role } };
      if (options?.method === "POST" && fail) throw fail;
      return { trips };
    },
  };
  const controller = createDriverTripsController({
    client,
    view: { render: (state) => renders.push(state) },
    now: () => at(now),
  });
  return { calls, renders, controller };
}

test("el chofer ve sus viajes con la acción disponible", async () => {
  const { renders, controller } = setup();
  await controller.start();
  const last = renders.at(-1);
  assert.equal(last.mode, "ready");
  assert.equal(last.trips[0].action, "start");
});

test("otro rol no consulta viajes de chofer", async () => {
  const { calls, renders, controller } = setup({ role: "CLERK" });
  await controller.start();
  assert.deepEqual(calls, [["/api/v1/auth/me", "GET"]]);
  assert.equal(renders.at(-1).mode, "forbidden");
});

test("inicia el viaje con POST y recarga la lista", async () => {
  const { calls, renders, controller } = setup();
  await controller.start();
  await controller.act(TRIP_ID, "start");
  assert.deepEqual(calls.at(-2), [
    `/api/v1/route-sheets/driver/trips/${TRIP_ID}/start`,
    "POST",
  ]);
  assert.equal(renders.at(-1).message, "Viaje iniciado.");
});

test("no envía una acción que no corresponde al estado del viaje", async () => {
  const { calls, controller } = setup({ now: "2030-01-01T08:00:00.000Z" });
  await controller.start();
  await controller.act(TRIP_ID, "start");
  await controller.act(TRIP_ID, "finish");
  assert(!calls.some(([, method]) => method === "POST"));
});

test("muestra el mensaje del servidor si la operación se rechaza", async () => {
  const fail = Object.assign(
    new Error("El viaje ya se inició; no se puede cambiar."),
    {
      status: 409,
    },
  );
  const { renders, controller } = setup({ fail });
  await controller.start();
  await controller.act(TRIP_ID, "start");
  assert.equal(renders.at(-1).message, fail.message);
});

// CRF-000030 T2: el chofer llega a su panel al iniciar sesión y desde el menú.
test("el chofer tiene destino de inicio, enlace de sesión y menú propios", async () => {
  const { loginDestination } = await import("../../src/auth/login-view.js");
  const { sessionLinkFor } = await import("../../src/auth/session-link.js");
  const { roleNavLinks } = await import("../../src/shell/role-nav.js");
  const panel = "/pages/viajes-chofer.html";
  assert.deepEqual(loginDestination("DRIVER"), {
    href: panel,
    label: "Mis viajes",
  });
  assert.equal(
    sessionLinkFor({ email: "c@x.test", role: "DRIVER" }).href,
    panel,
  );
  assert.deepEqual(
    roleNavLinks("DRIVER", panel).map(({ href }) => href),
    [panel],
  );
  // En páginas de otros roles solo ofrece volver a su panel.
  assert.deepEqual(
    roleNavLinks("DRIVER", "/pages/buses.html").map(({ href }) => href),
    [panel],
  );
});

// CRF-000030 T4: el chofer valida el abordaje desde la pantalla de CRF-000069.
test("el chofer entra a validar abordaje y desde ahí vuelve a su panel", async () => {
  const { canValidateBoarding, boardingFailure, createBoardingController } =
    await import("../../src/tickets/boarding-core.js");
  const { roleNavLinks } = await import("../../src/shell/role-nav.js");
  const driver = { role: "DRIVER", cooperative_id: "c" };
  assert.equal(canValidateBoarding(driver), true);
  assert.equal(canValidateBoarding({ role: "DRIVER" }), false);
  assert.equal(
    canValidateBoarding({ role: "CUSTOMER", cooperative_id: "c" }),
    false,
  );
  const renders = [];
  await createBoardingController({
    client: { request: async () => ({ user: driver }) },
    view: { render: (state) => renders.push(state) },
  }).start();
  assert.equal(renders.at(-1).mode, "ready");
  const failure = boardingFailure({
    status: 409,
    code: "BOARDING_TRIP_NOT_IN_PROGRESS",
    message: "Inicia tu viaje para validar el abordaje.",
  });
  assert.equal(failure.tone, "warning");
  assert.deepEqual(failure.lines, [
    "Inicia tu viaje para validar el abordaje.",
  ]);
  // La pantalla de abordaje no está en su menú: se abre desde el viaje en curso.
  assert.deepEqual(
    roleNavLinks("DRIVER", "/pages/validar-abordaje.html").map(
      ({ href }) => href,
    ),
    ["/pages/viajes-chofer.html"],
  );
});

test("un viaje finalizado se anuncia en la pantalla de abordaje", async () => {
  const { boardingFailure } =
    await import("../../src/tickets/boarding-core.js");
  const result = boardingFailure({
    status: 409,
    code: "BOARDING_TRIP_FINISHED",
    message: "El viaje ya finalizó; no admite más abordajes.",
  });
  assert.equal(result.tone, "warning");
  assert.equal(result.title, "Viaje finalizado");
  assert.deepEqual(result.lines, [
    "El viaje ya finalizó; no admite más abordajes.",
  ]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  BOARDINGS_PATH,
  boardingCodeFrom,
  boardingFailure,
  boardingResult,
  createBoardingController,
} from "../../src/tickets/boarding-core.js";

// CRF-000069: pantalla de validación de abordaje.
const CODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const boarding = {
  status: "BOARDED",
  code: CODE,
  boardedAt: "2030-01-01T13:00:00.000Z",
  passenger: { fullName: "Ana Uno", number: 1, total: 2 },
  trip: {
    origin: "Ambato",
    destination: "Quito",
    departureAt: "2030-01-01T08:00:00-05:00",
  },
};

function setup(request) {
  const events = [];
  const view = {
    render: (state) => events.push(["render", state]),
    setBusy: (busy) => events.push(["busy", busy]),
    result: (state) => events.push(["result", state]),
  };
  return {
    events,
    controller: createBoardingController({ client: { request }, view }),
  };
}

test("lee el QR del boleto o el código escrito", () => {
  assert.equal(boardingCodeFrom(`TRANSVIAJE:TICKET:${CODE}`), CODE);
  assert.equal(boardingCodeFrom(` ${CODE.toLowerCase()} `), CODE);
  assert.equal(boardingCodeFrom("https://example.ec"), null);
  assert.equal(boardingCodeFrom(`TRANSVIAJE:TICKET:${CODE}X`), null);
  assert.equal(boardingCodeFrom(null), null);
});

test("muestra el pasajero y el viaje del abordaje confirmado", () => {
  const view = boardingResult(boarding);
  assert.equal(view.tone, "success");
  assert.equal(view.title, "Abordaje confirmado");
  assert.equal(view.lines[0], "Pasajero: Ana Uno (1 de 2)");
  assert.equal(view.lines[1], "Viaje: Ambato → Quito");
  assert.match(view.lines[2], /^Salida: .*2030/u);
  assert.equal(view.lines[3], `Boleto: ${CODE}`);
});

test("traduce los rechazos sin perder la hora del primer uso", () => {
  const used = boardingFailure({
    code: "BOARDING_ALREADY_USED",
    message: "Este boleto ya se usó para abordar el 1/1/30 8:00.",
  });
  assert.deepEqual(used, {
    tone: "warning",
    title: "Boleto ya usado",
    lines: ["Este boleto ya se usó para abordar el 1/1/30 8:00."],
  });
  assert.equal(boardingFailure({ status: 404 }).title, "Boleto no válido");
  assert.equal(boardingFailure({ status: 403 }).title, "Acceso no permitido");
  assert.equal(boardingFailure({ status: 401 }).title, "Sesión vencida");
  assert.equal(boardingFailure({ status: 400 }).title, "Código no válido");
  assert.equal(boardingFailure({ status: 0 }).title, "No se pudo validar");
});

test("solo el personal de la cooperativa ve el formulario", async () => {
  for (const [user, mode] of [
    [{ role: "CLERK", cooperative_id: "c" }, "ready"],
    [{ role: "COOPERATIVE_ADMIN", cooperative_id: "c" }, "ready"],
    [{ role: "CUSTOMER" }, "forbidden"],
  ]) {
    const { controller, events } = setup(async () => ({ user }));
    await controller.start();
    assert.equal(events.at(-1)[1].mode, mode);
  }
  const { controller, events } = setup(async () => {
    throw Object.assign(new Error("401"), { status: 401 });
  });
  await controller.start();
  assert.equal(events.at(-1)[1].mode, "signed-out");
});

test("envía solo el código y muestra el resultado", async () => {
  const calls = [];
  const { controller, events } = setup(async (path, options) => {
    calls.push([path, options]);
    return { boarding };
  });
  await controller.validate(`TRANSVIAJE:TICKET:${CODE}`);
  assert.deepEqual(calls, [
    [BOARDINGS_PATH, { method: "POST", data: { qr: CODE } }],
  ]);
  assert.deepEqual(
    events.map(([name]) => name),
    ["busy", "result", "busy"],
  );
  assert.equal(events[1][1].title, "Abordaje confirmado");
});

test("un texto inválido no se envía", async () => {
  const calls = [];
  const { controller, events } = setup(async (path) => calls.push(path));
  await controller.validate("hola");
  assert.deepEqual(calls, []);
  assert.equal(events[0][1].title, "Código no válido");
});

test("la pantalla tiene el menú del personal y el panel del administrador la enlaza", async () => {
  const page = (name) =>
    readFile(new URL(`../../pages/${name}`, import.meta.url), "utf8");
  const boarding = await page("validar-abordaje.html");
  assert.match(
    boarding,
    /<nav data-role-nav aria-label="Menú de tu cuenta" hidden><\/nav>/,
  );
  assert.match(boarding, /src="\/src\/shell\/role-nav-page\.js"/);
  const panel = await page("operaciones-cooperativa.html");
  assert.match(panel, /href="\/pages\/validar-abordaje\.html"/);
});

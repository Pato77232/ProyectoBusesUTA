// CRF-000030 T1b: el administrador de la cooperativa crea choferes.
import test from "node:test";
import assert from "node:assert/strict";
import { createAccountController } from "../../src/admin/account-controller.js";

const cooperativeId = "00000000-0000-4000-8000-000000000001";
const password = "contraseña segura de prueba";
const credentials = {
  email: "chofer@example.ec",
  password,
  confirmation: password,
};
const admin = {
  user: {
    email: "operador@example.ec",
    role: "COOPERATIVE_ADMIN",
    cooperative_id: cooperativeId,
  },
};

function view() {
  const calls = [];
  const result = { calls };
  for (const method of [
    "setBusy",
    "showAccess",
    "notice",
    "deny",
    "invalid",
    "clearSecrets",
    "lockUncertain",
    "showResult",
    "clearResult",
  ])
    result[method] = (...args) => calls.push([method, ...args]);
  return result;
}

const controllerFor = (respond, rendered = view()) => {
  const calls = [];
  const client = {
    async request(path, options) {
      calls.push([path, options]);
      return path.endsWith("/me") ? admin : respond(path, options);
    },
  };
  return {
    calls,
    rendered,
    controller: createAccountController({
      client,
      view: rendered,
      kind: "drivers",
    }),
  };
};

test("crea el chofer en la ruta propia y muestra la cuenta", async () => {
  const { calls, rendered, controller } = controllerFor(() => ({
    user: {
      email: credentials.email,
      role: "DRIVER",
      cooperative_id: cooperativeId,
    },
  }));
  await controller.start();
  await controller.submit(credentials);
  assert.deepEqual(calls.at(-1), [
    "/api/v1/auth/drivers",
    { method: "POST", data: { email: credentials.email, password } },
  ]);
  assert(rendered.calls.some(([method]) => method === "showResult"));
});

test("una respuesta con otro rol no se presenta como chofer creado", async () => {
  const { rendered, controller } = controllerFor(() => ({
    user: {
      email: credentials.email,
      role: "CLERK",
      cooperative_id: cooperativeId,
    },
  }));
  await controller.start();
  await controller.submit(credentials);
  assert(!rendered.calls.some(([method]) => method === "showResult"));
});

test("un rol distinto del administrador no puede crear choferes", async () => {
  const calls = [];
  const rendered = view();
  const controller = createAccountController({
    client: {
      async request(path) {
        calls.push(path);
        return { user: { email: "o@example.ec", role: "CLERK" } };
      },
    },
    view: rendered,
    kind: "drivers",
  });
  await controller.start();
  await controller.submit(credentials);
  assert.deepEqual(calls, ["/api/v1/auth/me"]);
  assert(rendered.calls.some(([method]) => method === "deny"));
});

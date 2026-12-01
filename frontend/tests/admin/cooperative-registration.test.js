// TENANTS-02 (CRF-000012): alta de cooperativa y administrador en dos pasos.
// VALID-01 (CRF-000011): RUC con dígito verificador válido, como exige el alta.
import test from "node:test";
import assert from "node:assert/strict";
import { createCooperativesController } from "../../src/admin/cooperatives-controller.js";

const cooperativeId = "00000000-0000-4000-8000-000000000001";
const password = "contraseña segura de prueba";
const values = {
  name: "Cooperativa UTA",
  ruc: "1791000013001",
  email: "",
  phone: "",
  address: "",
  adminEmail: " principal@example.ec ",
  password,
  confirmation: password,
};
const failure = (status, code) =>
  Object.assign(new Error(code), { status, code });

function setup(reply) {
  const calls = [];
  const events = [];
  const client = {
    async request(path, options) {
      calls.push([path, options]);
      if (path.endsWith("/me"))
        return { user: { email: "global@example.ec", role: "SYSTEM_ADMIN" } };
      if (options?.method === "POST") return reply();
      return { cooperatives: [] };
    },
  };
  const view = new Proxy(
    {},
    {
      get:
        (_, method) =>
        (...args) =>
          events.push([method, ...args]),
    },
  );
  const controller = createCooperativesController({ client, view });
  const posts = () => calls.filter(([, o]) => o?.method === "POST");
  const last = (method) => events.filter(([m]) => m === method).at(-1);
  return { controller, events, posts, last };
}

const created = () => ({
  cooperative: { id: cooperativeId, name: values.name, ruc: values.ruc },
  admin: { email: "principal@example.ec", cooperative_id: cooperativeId },
});

test("Siguiente solo pasa al paso 2 con datos de cooperativa válidos", async () => {
  const { controller, last, posts } = setup(created);
  await controller.start();
  assert.deepEqual(last("showStep"), ["showStep", 1]);

  assert.equal(controller.next({ ...values, ruc: "123" }), false);
  assert.deepEqual(last("invalid")?.[1], "ruc");
  assert.deepEqual(last("showStep"), ["showStep", 1]);

  assert.equal(controller.next(values), true);
  assert.deepEqual(last("showStep"), ["showStep", 2]);
  controller.back();
  assert.deepEqual(last("showStep"), ["showStep", 1]);
  assert.equal(posts().length, 0);
});

test("finalizar envía la cooperativa y el administrador juntos", async () => {
  const { controller, posts, last } = setup(created);
  await controller.start();
  await controller.submit(values);

  assert.equal(posts().length, 1);
  assert.deepEqual(posts()[0][1].data, {
    cooperative: {
      name: "Cooperativa UTA",
      ruc: "1791000013001",
      email: null,
      phone: null,
      address: null,
    },
    admin: { email: "principal@example.ec", password },
  });
  assert.equal(last("showCreated")[2].email, "principal@example.ec");
  assert.ok(last("clearSecrets"));
  assert.deepEqual(last("showStep"), ["showStep", 1]);
});

test("una cuenta inválida no se envía y señala su campo", async () => {
  const { controller, posts, last } = setup(created);
  await controller.start();
  await controller.submit({ ...values, adminEmail: "sin-arroba" });
  assert.equal(last("invalid")[1], "adminEmail");
  await controller.submit({ ...values, confirmation: "otra contraseña larga" });
  assert.equal(last("invalid")[1], "confirmation");
  assert.equal(posts().length, 0);
});

test("datos de cooperativa inválidos al finalizar vuelven al paso 1", async () => {
  const { controller, posts, last } = setup(created);
  await controller.start();
  await controller.submit({ ...values, name: " " });
  assert.deepEqual(last("showStep"), ["showStep", 1]);
  assert.equal(last("invalid")[1], "name");
  assert.equal(posts().length, 0);
});

test("un correo ocupado se explica junto al correo y permite corregirlo", async () => {
  const { controller, posts, last } = setup(() => {
    throw failure(409, "ADMIN_ALREADY_EXISTS");
  });
  await controller.start();
  await controller.submit(values);
  assert.equal(last("invalid")[1], "adminEmail");
  assert.match(last("invalid")[2], /No se creó nada/);
  await controller.submit(values);
  assert.equal(posts().length, 2);
});

test("un RUC duplicado vuelve al paso 1 y marca el RUC", async () => {
  const { controller, last } = setup(() => {
    throw failure(409, "COOPERATIVE_ALREADY_EXISTS");
  });
  await controller.start();
  await controller.submit(values);
  assert.deepEqual(last("showStep"), ["showStep", 1]);
  assert.equal(last("invalid")[1], "ruc");
});

// VALID-01 (CRF-000011): RUC con dígito verificador, teléfono y campo del servidor.
test("Siguiente rechaza un RUC con dígito verificador inválido", async () => {
  const { controller, last } = setup(created);
  await controller.start();
  assert.equal(controller.next({ ...values, ruc: "1791000014001" }), false);
  assert.equal(last("invalid")[1], "ruc");
  assert.match(last("invalid")[2], /dígito verificador/);
});

test("Siguiente rechaza un teléfono que no es celular ni fijo ecuatoriano", async () => {
  const { controller, last } = setup(created);
  await controller.start();
  assert.equal(controller.next({ ...values, phone: "0812345678" }), false);
  assert.equal(last("invalid")[1], "phone");
  assert.equal(controller.next({ ...values, phone: "(03) 242-1234" }), true);
  assert.equal(controller.next({ ...values, phone: "099 123 4567" }), true);
});

test("el campo que indica el servidor se marca en su paso con su mensaje", async () => {
  const cases = [
    ["cooperative.phone", "phone", 1],
    ["cooperative.ruc", "ruc", 1],
    ["admin.password", "password", 2],
    ["admin.email", "adminEmail", 2],
  ];
  for (const [serverField, field, step] of cases) {
    const { controller, last } = setup(() => {
      throw Object.assign(failure(400, "VALIDATION_ERROR"), {
        field: serverField,
        message: "Mensaje del servidor.",
      });
    });
    await controller.start();
    await controller.submit(values);
    assert.deepEqual(last("showStep"), ["showStep", step], serverField);
    assert.deepEqual(last("invalid").slice(1), [
      field,
      "Mensaje del servidor.",
    ]);
  }
});

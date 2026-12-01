import assert from "node:assert/strict";
import { test } from "node:test";
import { createBusInventoryController } from "../../src/fleet/bus-inventory-controller.js";

const GROUP_A = "11111111-1111-4111-8111-111111111111";
const GROUP_B = "22222222-2222-4222-8222-222222222222";
const BUS_A = {
  id: "33333333-3333-4333-8333-333333333333",
  busGroupId: GROUP_A,
  busGroupName: "Interprovincial",
  plate: "AAA-0001",
  unitNumber: 1,
  capacity: 42,
  photoCount: 1,
  status: "ACTIVE",
};
const BUS_B = {
  ...BUS_A,
  id: "44444444-4444-4444-8444-444444444444",
  busGroupId: GROUP_B,
  busGroupName: "Cantonal",
  unitNumber: 2,
  plate: "AAA-0002",
};
const BUS_C = {
  ...BUS_A,
  id: "55555555-5555-4555-8555-555555555555",
  unitNumber: 3,
  plate: "AAA-0003",
  status: "INACTIVE",
};

function fixture(initial = [BUS_A, BUS_B, BUS_C]) {
  let buses = initial;
  let statusError;
  const calls = [];
  const events = [];
  const view = Object.fromEntries(
    [
      "filters",
      "showList",
      "loading",
      "blocked",
      "signedOut",
      "failed",
      "notice",
      "statusFailed",
    ].map((event) => [event, (...args) => events.push([event, ...args])]),
  );
  const client = {
    async request(path, options = {}) {
      calls.push([path, options]);
      if (path === "/api/v1/auth/me")
        return {
          user: {
            id: BUS_A.id,
            cooperative_id: GROUP_A,
            role: "COOPERATIVE_ADMIN",
          },
        };
      if (path === "/api/v1/buses") return { buses };
      if (options.method === "PATCH") {
        if (statusError) throw statusError;
        return { bus: { id: BUS_A.id, status: options.data.status } };
      }
      throw new Error("Petición inesperada");
    },
  };
  return {
    controller: createBusInventoryController({
      client,
      view,
      location: { search: "" },
    }),
    events,
    calls,
    last: (name) => events.filter(([event]) => event === name).at(-1),
    replace: (replacement) => {
      buses = replacement;
    },
    failStatus: (status) => {
      statusError = { status };
    },
  };
}

test("Todos muestra el inventario completo y grupos ordenados sin duplicados", async () => {
  const f = fixture();
  await f.controller.start();
  assert.deepEqual(f.last("showList"), ["showList", [BUS_A, BUS_B, BUS_C]]);
  assert.deepEqual(f.last("filters"), [
    "filters",
    [
      { id: GROUP_B, name: "Cantonal" },
      { id: GROUP_A, name: "Interprovincial" },
    ],
    "",
    3,
  ]);
});

test("filtra por UUID incluyendo inactivos; Todos restaura orden sin más peticiones", async () => {
  const f = fixture();
  await f.controller.start();
  f.controller.filterByGroup(GROUP_A);
  assert.deepEqual(f.last("showList"), ["showList", [BUS_A, BUS_C]]);
  assert.equal(f.last("filters")[2], GROUP_A);
  f.controller.filterByGroup(GROUP_B);
  assert.deepEqual(f.last("showList"), ["showList", [BUS_B]]);
  f.controller.filterByGroup("");
  assert.deepEqual(f.last("showList"), ["showList", [BUS_A, BUS_B, BUS_C]]);
  assert.equal(f.calls.length, 2);
});

test("dos grupos homónimos no mezclan unidades", async () => {
  const other = { ...BUS_B, busGroupName: BUS_A.busGroupName };
  const f = fixture([BUS_A, other]);
  await f.controller.start();
  f.controller.filterByGroup(GROUP_B);
  assert.deepEqual(f.last("showList"), ["showList", [other]]);
  assert.equal(f.last("filters")[1].length, 2);
});

test("ignora grupos ajenos o malformados y no permite filtrar antes de cargar", async () => {
  const f = fixture();
  f.controller.filterByGroup(GROUP_A);
  assert.equal(f.events.length, 0);
  await f.controller.start();
  f.controller.filterByGroup(GROUP_A);
  const count = f.events.length;
  for (const id of [
    "desconocido",
    "66666666-6666-4666-8666-666666666666",
    null,
  ])
    f.controller.filterByGroup(id);
  assert.equal(f.events.length, count);
  assert.equal(f.calls.length, 2);
});

test("inventario vacío no inventa grupos ni unidades", async () => {
  const f = fixture([]);
  await f.controller.start();
  assert.deepEqual(f.last("showList"), ["showList", []]);
  assert.deepEqual(f.last("filters"), ["filters", [], "", 0]);
});

test("respuesta con UUID de grupo inválido se rechaza antes de presentar tarjetas", async () => {
  const f = fixture([{ ...BUS_A, busGroupId: "ajeno" }]);
  await f.controller.start();
  assert.equal(f.last("showList"), undefined);
  assert.match(f.last("failed")[1], /No pudimos cargar/);
});

test("el cambio de estado refresca datos y conserva el grupo seleccionado", async () => {
  const f = fixture();
  await f.controller.start();
  f.controller.filterByGroup(GROUP_A);
  const updated = { ...BUS_A, status: "INACTIVE" };
  f.replace([updated, BUS_B, BUS_C]);
  await f.controller.changeStatus(BUS_A, "INACTIVE");
  assert.deepEqual(f.last("showList"), ["showList", [updated, BUS_C]]);
  assert.equal(f.last("filters")[2], GROUP_A);
  assert.equal(f.last("notice")[0], "notice");
});

test("si desaparecen las unidades del grupo conserva opción y vacío; Todos recupera el resto", async () => {
  const f = fixture();
  await f.controller.start();
  f.controller.filterByGroup(GROUP_A);
  f.replace([BUS_B]);
  await f.controller.changeStatus(BUS_A, "INACTIVE");
  assert.deepEqual(f.last("showList"), ["showList", []]);
  assert.equal(
    f.last("filters")[1].some((g) => g.id === GROUP_A),
    true,
  );
  f.controller.filterByGroup("");
  assert.deepEqual(f.last("showList"), ["showList", [BUS_B]]);
});

for (const status of [401, 403]) {
  test(`un ${status} invalida la caché e impide recuperar tarjetas con el filtro`, async () => {
    const f = fixture();
    await f.controller.start();
    f.controller.filterByGroup(GROUP_A);
    f.failStatus(status);
    await f.controller.changeStatus(BUS_A, "INACTIVE");
    assert.equal(f.events.at(-1)[0], status === 401 ? "signedOut" : "blocked");
    const count = f.events.length;
    f.controller.filterByGroup("");
    assert.equal(f.events.length, count);
  });
}

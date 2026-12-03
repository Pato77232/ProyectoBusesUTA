import test from "node:test";
import assert from "node:assert/strict";
import {
  PREVIOUS_LOGO_PATH,
  RESTORE_CONFIRMATION,
  RESTORE_LOGO_PATH,
  previousLogoSource,
} from "../../src/admin/cooperative-profile-core.js";
import { createCooperativeProfileController } from "../../src/admin/cooperative-profile-controller.js";

// CRF-000066: logo anterior y restitución desde el perfil de la cooperativa.
const profile = { name: "Cooperativa Ambato", hasLogo: true, logoVersion: 1796190000000 };

function setup(request) {
  const events = [];
  const view = {
    render: (state) => events.push(["render", state]),
    setBusy: (busy) => events.push(["busy", busy]),
    showError: (error) => events.push(["error", error]),
    saved: (state) => events.push(["saved", state]),
  };
  return {
    events,
    controller: createCooperativeProfileController({ client: { request }, view }),
  };
}

test("el logo anterior se pide con la versión del vigente para no usar caché", () => {
  assert.equal(previousLogoSource(profile), `${PREVIOUS_LOGO_PATH}?v=1796190000000`);
  assert.equal(previousLogoSource({ ...profile, hasLogo: false }), null);
  assert.equal(previousLogoSource({ ...profile, logoVersion: null }), null);
  assert.equal(previousLogoSource(null), null);
});

test("restituye tras confirmar y muestra el perfil devuelto", async () => {
  const calls = [];
  const { controller, events } = setup(async (path, options) => {
    calls.push([path, options]);
    return { profile };
  });
  const asked = [];
  await controller.restoreLogo((message) => {
    asked.push(message);
    return true;
  });
  assert.deepEqual(asked, [RESTORE_CONFIRMATION]);
  assert.deepEqual(calls, [[RESTORE_LOGO_PATH, { method: "POST" }]]);
  assert.deepEqual(events, [
    ["busy", true],
    ["saved", { message: "Se restituyó el logo anterior.", profile }],
    ["busy", false],
  ]);
});

test("si no se confirma no envía nada", async () => {
  const calls = [];
  const { controller, events } = setup(async (path) => calls.push(path));
  await controller.restoreLogo(() => false);
  assert.deepEqual(calls, []);
  assert.deepEqual(events, []);
});

test("sin logo anterior muestra el mensaje del servidor", async () => {
  const message = "Tu cooperativa no tiene un logo anterior para restituir.";
  const { controller, events } = setup(async () => {
    throw Object.assign(new Error(message), {
      status: 404,
      code: "PREVIOUS_LOGO_NOT_FOUND",
    });
  });
  await controller.restoreLogo(() => true);
  assert.deepEqual(events[1], ["error", { field: null, message }]);
});

test("una sesión vencida lleva al aviso de sesión", async () => {
  const { controller, events } = setup(async () => {
    throw Object.assign(new Error("401"), { status: 401 });
  });
  await controller.restoreLogo(() => true);
  assert.equal(events[1][0], "render");
  assert.equal(events[1][1].mode, "signed-out");
});

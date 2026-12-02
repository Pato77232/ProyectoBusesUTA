import test from "node:test";
import assert from "node:assert/strict";
import {
  brandingFor,
  validateLogo,
  validateProfile,
} from "../../src/admin/cooperative-profile-core.js";
import { createCooperativeProfileController } from "../../src/admin/cooperative-profile-controller.js";
import {
  applyBranding,
  loadCooperativeBranding,
} from "../../src/admin/cooperative-branding.js";

const cooperativeId = "00000000-0000-4000-8000-000000000002";
const admin = { role: "COOPERATIVE_ADMIN", cooperative_id: cooperativeId };
const clerk = { role: "CLERK", cooperative_id: cooperativeId };
const profile = {
  name: "Cooperativa Ambato",
  phone: "032420000",
  address: null,
  description: null,
  primaryColor: "#0a5aa0",
  secondaryColor: "#f2b705",
  hasLogo: true,
  logoVersion: 1796190000000,
};
const values = {
  name: "Cooperativa Ambato",
  phone: "099 123 4567",
  address: "Av. Cevallos",
  description: "Servicio interprovincial",
  primaryColor: "#0a5aa0",
  secondaryColor: "#f2b705",
};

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

test("valida el perfil con las mismas reglas que el servidor", () => {
  assert.equal(validateProfile(values), null);
  assert.equal(validateProfile({ ...values, name: " A " }), "name");
  assert.equal(validateProfile({ ...values, phone: "12345" }), "phone");
  assert.equal(validateProfile({ ...values, address: "a".repeat(201) }), "address");
  assert.equal(validateProfile({ ...values, description: "a".repeat(501) }), "description");
  assert.equal(validateProfile({ ...values, primaryColor: "azul" }), "primaryColor");
  assert.equal(validateProfile({ ...values, secondaryColor: "#abc" }), "secondaryColor");
  assert.equal(validateProfile({ ...values, phone: "" }), null);
});

test("acepta solo logos PNG o JPEG de hasta 1 MB", () => {
  assert.equal(validateLogo({ type: "image/png", size: 10 }), true);
  assert.equal(validateLogo({ type: "image/jpeg", size: 1_048_576 }), true);
  assert.equal(validateLogo({ type: "image/gif", size: 10 }), false);
  assert.equal(validateLogo({ type: "image/png", size: 1_048_577 }), false);
  assert.equal(validateLogo(undefined), false);
});

test("carga el perfil solo para el administrador de cooperativa", async () => {
  const calls = [];
  const { controller, events } = setup(async (path) => {
    calls.push(path);
    return path === "/api/v1/auth/me" ? { user: admin } : { profile };
  });
  await controller.start();
  assert.deepEqual(calls, ["/api/v1/auth/me", "/api/v1/cooperatives/me"]);
  assert.deepEqual(events.at(-1), [
    "render",
    { mode: "ready", message: "Perfil de tu cooperativa.", profile },
  ]);

  const denied = setup(async () => ({ user: clerk }));
  await denied.controller.start();
  assert.equal(denied.events.at(-1)[1].mode, "forbidden");
});

test("no envía datos inválidos y muestra el error junto al campo", async () => {
  let called = false;
  const { controller, events } = setup(async () => {
    called = true;
  });
  await controller.save({ ...values, primaryColor: "rojo" });
  assert.equal(called, false);
  assert.deepEqual(events, [
    [
      "error",
      { field: "primaryColor", message: "Elige un color principal en formato #RRGGBB." },
    ],
  ]);
});

test("guarda el perfil y muestra el error de campo que devuelve el servidor", async () => {
  const requests = [];
  const { controller, events } = setup(async (path, options) => {
    requests.push([path, options]);
    return { profile };
  });
  await controller.save(values);
  assert.deepEqual(requests, [["/api/v1/cooperatives/me", { method: "PATCH", data: values }]]);
  assert.deepEqual(events.at(-2), ["saved", { message: "Perfil guardado.", profile }]);
  assert.deepEqual(events.at(-1), ["busy", false]);

  const rejected = setup(async () => {
    throw Object.assign(new Error("Datos del perfil inválidos."), {
      status: 400,
      code: "VALIDATION_ERROR",
      field: "profile.phone",
    });
  });
  await rejected.controller.save(values);
  assert.equal(rejected.events.find(([kind]) => kind === "error")[1].field, "phone");
});

test("sube el logo como formulario y rechaza archivos no permitidos sin enviarlos", async () => {
  const requests = [];
  const { controller, events } = setup(async (path, options) => {
    requests.push([path, options]);
    return { profile };
  });
  await controller.uploadLogo(new File(["x"], "logo.gif", { type: "image/gif" }));
  assert.equal(requests.length, 0);
  assert.equal(events.at(-1)[1].field, "logo");

  await controller.uploadLogo(new File(["png"], "logo.png", { type: "image/png" }));
  assert.equal(requests[0][0], "/api/v1/cooperatives/me/logo");
  assert.equal(requests[0][1].method, "PUT");
  assert.equal(requests[0][1].formData.get("logo").name, "logo.png");
  assert.deepEqual(events.at(-2), ["saved", { message: "Logo actualizado.", profile }]);
});

test("la identidad visual aplica solo al personal y con colores válidos", () => {
  assert.deepEqual(brandingFor(clerk, profile), {
    name: "Cooperativa Ambato",
    primaryColor: "#0a5aa0",
    secondaryColor: "#f2b705",
    logoSrc: "/api/v1/cooperatives/me/logo?v=1796190000000",
  });
  assert.equal(brandingFor({ role: "CUSTOMER" }, profile), null);
  assert.equal(
    brandingFor(admin, { ...profile, primaryColor: "url(x)", hasLogo: false }).primaryColor,
    null,
  );
});

function fakeDocument() {
  const created = [];
  const element = (tag) => {
    const node = {
      tag,
      children: [],
      className: "",
      textContent: "",
      append: (...nodes) => node.children.push(...nodes),
      after: (other) => created.push(["after", other]),
      querySelector: () => null,
    };
    return node;
  };
  const properties = {};
  const classes = new Set();
  const header = element("div");
  header.firstElementChild = element("a");
  return {
    properties,
    classes,
    created,
    documentElement: { style: { setProperty: (key, value) => (properties[key] = value) } },
    body: { classList: { add: (name) => classes.add(name) } },
    createElement: element,
    querySelector: (selector) => (selector === ".site-header .container" ? header : null),
  };
}

test("muestra el logo y el nombre como texto y define las variables de color", () => {
  const document = fakeDocument();
  applyBranding(document, {
    ...brandingFor(clerk, profile),
    name: "<img src=x onerror=alert(1)>",
  });
  assert.deepEqual(document.properties, {
    "--coop-primary": "#0a5aa0",
    "--coop-secondary": "#f2b705",
  });
  assert.equal(document.classes.has("coop-branded"), true);
  const identity = document.created[0][1];
  const [logo, name] = identity.children;
  assert.equal(logo.alt, "Logo de <img src=x onerror=alert(1)>");
  assert.equal(name.textContent, "<img src=x onerror=alert(1)>");
});

test("la marca no se aplica a otros roles ni rompe la página si falla", async () => {
  const document = fakeDocument();
  const customer = await loadCooperativeBranding({
    client: { request: async () => ({ user: { role: "CUSTOMER" } }) },
    document,
  });
  assert.equal(customer, false);
  const failing = await loadCooperativeBranding({
    client: {
      request: async () => {
        throw new Error("sin red");
      },
    },
    document,
  });
  assert.equal(failing, false);
  assert.equal(document.classes.size, 0);
});

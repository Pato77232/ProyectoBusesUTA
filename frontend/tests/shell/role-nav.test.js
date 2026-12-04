import test from "node:test";
import assert from "node:assert/strict";
import {
  ROLE_MENUS,
  mountRoleNav,
  renderRoleNav,
  roleNavLinks,
} from "../../src/shell/role-nav.js";

const hrefs = (links) => links.map(({ href }) => href);
const allPages = (role) =>
  new Set(
    ROLE_MENUS[role].sections.flatMap(({ items, alsoOn = [] }) => [
      ...items.map(({ href }) => href),
      ...alsoOn,
    ]),
  );

// Documento mínimo: solo lo que usa renderRoleNav.
function fakeNav() {
  const make = (tag) => ({
    tag,
    children: [],
    attributes: {},
    append(...nodes) {
      this.children.push(...nodes);
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  });
  const nav = make("nav");
  nav.hidden = true;
  nav.ownerDocument = { createElement: make };
  nav.replaceChildren = (...nodes) => {
    nav.children = nodes;
  };
  return nav;
}

const client = (response) => ({
  async request(path) {
    assert.equal(path, "/api/v1/auth/me");
    if (response instanceof Error) throw response;
    return response;
  },
});

test("criterio 1: ningún rol recibe páginas de otro rol", () => {
  const roles = Object.keys(ROLE_MENUS);
  for (const role of roles) {
    for (const other of roles.filter((name) => name !== role)) {
      for (const path of allPages(role)) {
        if (allPages(other).has(path)) continue;
        const links = roleNavLinks(other, path);
        assert.deepEqual(
          hrefs(links),
          [ROLE_MENUS[other].panel.href],
          `${other} en ${path} solo vuelve a su panel`,
        );
      }
    }
  }
});

test("un rol desconocido o sin sesión no ve opciones", () => {
  assert.deepEqual(roleNavLinks("CONTROLLER", "/pages/buses.html"), []);
  assert.deepEqual(roleNavLinks(undefined, "/pages/buses.html"), []);
  assert.deepEqual(roleNavLinks("toString", "/pages/buses.html"), []);
});

test("criterio 2: cada página interna ofrece volver al panel del rol", () => {
  for (const [role, menu] of Object.entries(ROLE_MENUS)) {
    for (const path of allPages(role)) {
      assert.ok(
        hrefs(roleNavLinks(role, path)).includes(menu.panel.href),
        `${role} en ${path}`,
      );
    }
  }
});

test("el administrador de cooperativa ve las opciones del tema actual", () => {
  const links = roleNavLinks("COOPERATIVE_ADMIN", "/pages/grupos-buses.html");
  assert.deepEqual(hrefs(links), [
    "/pages/operaciones-cooperativa.html",
    "/pages/buses.html",
    "/pages/grupos-buses.html",
    "/pages/plantillas-asientos.html",
    "/pages/tipos-asiento.html",
    "/pages/registrar-bus.html",
  ]);
  assert.equal(links[0].label, "Panel: Operaciones");
  assert.deepEqual(
    links.filter(({ current }) => current).map(({ href }) => href),
    ["/pages/grupos-buses.html"],
  );
});

test("programar una hoja pertenece a Hojas de ruta sin enlace directo", () => {
  const links = roleNavLinks("COOPERATIVE_ADMIN", "/pages/programar-hoja.html");
  assert.deepEqual(hrefs(links), [
    "/pages/operaciones-cooperativa.html",
    "/pages/hojas-ruta.html",
  ]);
  assert.ok(links.every(({ current }) => !current));
});

test("el oficinista y el cliente no duplican su panel", () => {
  assert.deepEqual(hrefs(roleNavLinks("CLERK", "/pages/boleteria.html")), [
    "/pages/hojas-ruta.html",
    "/pages/boleteria.html",
    "/pages/comprobantes.html",
    "/pages/acreditaciones.html",
    "/pages/validar-abordaje.html",
  ]);
  assert.deepEqual(hrefs(roleNavLinks("CUSTOMER", "/pages/boletos.html")), [
    "/pages/mi-cuenta.html",
    "/pages/buscar-viajes.html",
    "/pages/historial-reservas.html",
    "/pages/boletos.html",
    "/pages/mi-perfil.html",
  ]);
});

test("criterio 3: Administración General agrupa sus opciones por tema", () => {
  const sections = ROLE_MENUS.SYSTEM_ADMIN.sections.map(({ title, items }) => [
    title,
    hrefs(items),
  ]);
  assert.deepEqual(sections, [
    ["Cooperativas", ["/pages/cooperativas.html"]],
    ["Usuarios", ["/pages/administrador-cooperativa.html"]],
    [
      "Catálogos",
      ["/pages/catalogos-buses.html", "/pages/catalogo-geografico.html"],
    ],
  ]);
});

test("renderiza enlaces y marca la página actual", () => {
  const nav = fakeNav();
  renderRoleNav(nav, roleNavLinks("CLERK", "/pages/comprobantes.html"));
  assert.equal(nav.hidden, false);
  const anchors = nav.children[0].children.map((item) => item.children[0]);
  assert.deepEqual(
    anchors.map(({ textContent }) => textContent),
    [
      "Hojas de ruta",
      "Vender en boletería",
      "Comprobantes",
      "Acreditar beneficios",
      "Validar abordaje",
    ],
  );
  assert.deepEqual(anchors[2].attributes, { "aria-current": "page" });
  assert.deepEqual(anchors[0].attributes, {});
});

test("sin sesión el menú queda oculto", async () => {
  const nav = fakeNav();
  const links = await mountRoleNav({
    client: client(Object.assign(new Error("401"), { status: 401 })),
    nav,
    path: "/pages/buses.html",
  });
  assert.deepEqual(links, []);
  assert.equal(nav.hidden, true);
  assert.equal(nav.children.length, 0);
});

test("con sesión monta el menú del rol autenticado", async () => {
  const nav = fakeNav();
  const links = await mountRoleNav({
    client: client({ user: { email: "o@x.test", role: "CLERK" } }),
    nav,
    path: "/pages/acreditaciones.html",
  });
  assert.equal(links.length, 5);
  assert.equal(nav.hidden, false);
  assert.deepEqual(await mountRoleNav({ client: client({}), nav: null }), []);
});

test("CRF-000044 (C-06): el oficinista llega a las hojas de ruta desde su menú", () => {
  assert.deepEqual(
    hrefs(roleNavLinks("CLERK", "/pages/comprobantes.html")).slice(0, 1),
    ["/pages/hojas-ruta.html"],
  );
  const editor = roleNavLinks("CLERK", "/pages/programar-hoja.html");
  assert.ok(hrefs(editor).includes("/pages/hojas-ruta.html"));
  assert.ok(editor.every(({ current }) => !current));
});

test("CRF-000069: el personal de la cooperativa llega a Validar abordaje desde su menú", () => {
  const boarding = "/pages/validar-abordaje.html";
  assert.ok(
    hrefs(roleNavLinks("CLERK", "/pages/comprobantes.html")).includes(boarding),
  );
  const clerk = roleNavLinks("CLERK", boarding);
  assert.deepEqual(
    clerk.filter(({ current }) => current).map(({ href }) => href),
    [boarding],
  );
  assert.deepEqual(hrefs(roleNavLinks("COOPERATIVE_ADMIN", boarding)), [
    "/pages/operaciones-cooperativa.html",
    boarding,
  ]);
  assert.deepEqual(hrefs(roleNavLinks("CUSTOMER", boarding)), [
    "/pages/mi-cuenta.html",
  ]);
  assert.deepEqual(hrefs(roleNavLinks("SYSTEM_ADMIN", boarding)), [
    "/pages/cooperativas.html",
  ]);
});

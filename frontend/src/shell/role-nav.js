// CRF-000025 (C-25): menú único por rol. Solo es presentación: el backend
// sigue validando rol y cooperativa en cada operación.
const SESSION_PATH = "/api/v1/auth/me";

const page = (href, label) => ({ href: `/pages/${href}.html`, label });

export const ROLE_MENUS = Object.freeze({
  SYSTEM_ADMIN: {
    panel: page("cooperativas", "Administración General"),
    sections: [
      {
        title: "Cooperativas",
        items: [page("cooperativas", "Cooperativas")],
      },
      {
        title: "Usuarios",
        items: [page("administrador-cooperativa", "Administradores")],
      },
      {
        title: "Catálogos",
        items: [
          page("catalogos-buses", "Marcas y chasis"),
          page("catalogo-geografico", "Catálogo geográfico"),
        ],
      },
    ],
  },
  COOPERATIVE_ADMIN: {
    panel: page("operaciones-cooperativa", "Operaciones"),
    sections: [
      {
        title: "Flota",
        items: [
          page("buses", "Flota"),
          page("grupos-buses", "Grupos"),
          page("plantillas-asientos", "Plantillas"),
          page("tipos-asiento", "Tipos de asiento"),
          page("registrar-bus", "Registrar bus"),
        ],
      },
      {
        title: "Frecuencias",
        items: [
          page("frecuencias", "Frecuencias"),
          page("crear-frecuencia", "Crear frecuencia"),
          page("horarios-frecuencias", "Horarios"),
        ],
      },
      {
        title: "Hojas de ruta",
        items: [page("hojas-ruta", "Hojas de ruta")],
        // Se abren desde una hoja concreta (?id=), no desde el menú.
        alsoOn: ["/pages/programar-hoja.html", "/pages/choferes-hoja.html"],
      },
      {
        title: "Cooperativa",
        items: [
          page("perfil-cooperativa", "Perfil"),
          page("oficinistas", "Oficinistas"),
          page("choferes", "Choferes"),
        ],
      },
      {
        // CRF-000069: el personal de la cooperativa valida el QR al abordar.
        title: "Abordaje",
        items: [page("validar-abordaje", "Validar abordaje")],
      },
    ],
  },
  CLERK: {
    panel: page("comprobantes", "Comprobantes"),
    sections: [
      {
        title: "Oficina",
        // CRF-000044 (C-06): el oficinista entra a las hojas de ruta desde su menú.
        items: [
          page("hojas-ruta", "Hojas de ruta"),
          page("boleteria", "Vender en boletería"),
          page("comprobantes", "Comprobantes"),
          page("acreditaciones", "Acreditar beneficios"),
          // CRF-000069: validación del QR del boleto al abordar.
          page("validar-abordaje", "Validar abordaje"),
        ],
        alsoOn: ["/pages/programar-hoja.html"],
      },
    ],
  },
  // CRF-000030 T2: el chofer solo opera sus viajes asignados.
  DRIVER: {
    panel: page("viajes-chofer", "Mis viajes"),
    sections: [
      {
        title: "Chofer",
        items: [page("viajes-chofer", "Mis viajes")],
      },
    ],
  },
  CUSTOMER: {
    panel: page("mi-cuenta", "Mi cuenta"),
    sections: [
      {
        title: "Mis viajes",
        items: [
          page("mi-cuenta", "Mi cuenta"),
          page("buscar-viajes", "Buscar viajes"),
          page("historial-reservas", "Mis reservas"),
          page("boletos", "Mis boletos"),
          page("mi-perfil", "Mis datos"),
        ],
      },
    ],
  },
});

// Enlaces del menú para la página actual. Un rol desconocido no ve nada; una
// página ajena al rol solo ofrece volver a su panel (criterio 1). En una
// página del rol se muestran el panel y las opciones de su tema.
export function roleNavLinks(role, path) {
  const menu = Object.hasOwn(ROLE_MENUS, role) ? ROLE_MENUS[role] : null;
  if (!menu) return [];
  const section = menu.sections.find(
    ({ items, alsoOn = [] }) =>
      items.some(({ href }) => href === path) || alsoOn.includes(path),
  );
  const items = section ? section.items : [];
  const withPanel = items.some(({ href }) => href === menu.panel.href)
    ? items
    : [{ ...menu.panel, label: `Panel: ${menu.panel.label}` }, ...items];
  return withPanel.map((item) => ({
    ...item,
    current: item.href === path,
  }));
}

export function renderRoleNav(nav, links) {
  const doc = nav.ownerDocument;
  const list = doc.createElement("ul");
  list.className = "nav-list list-unstyled d-flex flex-wrap gap-2 mb-0";
  for (const { href, label, current } of links) {
    const item = doc.createElement("li");
    const anchor = doc.createElement("a");
    anchor.href = href;
    anchor.textContent = label;
    if (current) anchor.setAttribute("aria-current", "page");
    item.append(anchor);
    list.append(item);
  }
  nav.replaceChildren(list);
  nav.hidden = links.length === 0;
}

export async function mountRoleNav({ client, nav, path }) {
  if (!nav) return [];
  let user = null;
  try {
    ({ user } = (await client.request(SESSION_PATH)) ?? {});
  } catch {
    // Sin sesión: la página muestra su propio acceso al inicio de sesión.
    return [];
  }
  const links = roleNavLinks(user?.role, path);
  renderRoleNav(nav, links);
  return links;
}

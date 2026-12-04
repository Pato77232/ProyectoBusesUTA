import { brandingColors } from "./branding-colors.js";
import {
  PROFILE_PATH,
  SESSION_PATH,
  brandingFor,
  isStaff,
} from "./cooperative-profile-core.js";

// CRF-000060: el personal ve el logo, el nombre y los colores de su cooperativa.
export function applyBranding(document, branding) {
  if (!branding) return false;
  const root = document.documentElement;
  const colors = brandingColors(branding);
  root.style.setProperty("--coop-primary", colors["--coop-primary"]);
  root.style.setProperty("--coop-secondary", colors["--coop-secondary"]);
  // El contraste acompaña al tema del cuerpo, también en documentos embebidos.
  document.body.style?.setProperty(
    "--coop-on-primary",
    colors["--coop-on-primary"],
  );
  document.body.style?.setProperty(
    "--coop-on-secondary",
    colors["--coop-on-secondary"],
  );
  document.body.style?.setProperty(
    "--coop-readable-primary",
    colors["--coop-readable-primary"],
  );
  document.body.classList.add("coop-branded");
  const header = document.querySelector(".site-header .container");
  if (!header) return true;
  header.querySelector(".coop-identity")?.remove();
  const identity = document.createElement("span");
  identity.className = "coop-identity";
  if (branding.logoSrc) {
    const logo = document.createElement("img");
    logo.className = "coop-logo";
    logo.src = branding.logoSrc;
    logo.alt = `Logo de ${branding.name}`;
    logo.addEventListener?.(
      "error",
      () => {
        logo.hidden = true;
      },
      { once: true },
    );
    identity.append(logo);
  }
  const name = document.createElement("span");
  name.className = "coop-name";
  // Texto, nunca HTML: el nombre lo escribe el administrador.
  name.textContent = branding.name;
  identity.append(name);
  header.firstElementChild?.after(identity);
  return true;
}

/** La marca es un complemento: si algo falla, la página sigue con el estilo base. */
export async function loadCooperativeBranding({ client, document }) {
  try {
    const { user } = (await client.request(SESSION_PATH)) ?? {};
    if (!isStaff(user)) return false;
    const { profile } = await client.request(PROFILE_PATH);
    return applyBranding(document, brandingFor(user, profile));
  } catch {
    return false;
  }
}

// CRF-000060: reglas compartidas del perfil y de la identidad visual de la cooperativa.
export const PROFILE_PATH = "/api/v1/cooperatives/me";
export const LOGO_PATH = "/api/v1/cooperatives/me/logo";
// CRF-000066: logo anterior y restitución.
export const PREVIOUS_LOGO_PATH = "/api/v1/cooperatives/me/logo/previous";
export const RESTORE_LOGO_PATH = "/api/v1/cooperatives/me/logo/restore";
export const RESTORE_CONFIRMATION =
  "¿Restituir el logo anterior? El logo actual quedará guardado como anterior.";

/** El anterior cambia cada vez que cambia el vigente: su versión evita la caché. */
export function previousLogoSource(profile) {
  return profile?.hasLogo && Number.isSafeInteger(profile.logoVersion)
    ? `${PREVIOUS_LOGO_PATH}?v=${profile.logoVersion}`
    : null;
}
export const SESSION_PATH = "/api/v1/auth/me";
export const MAX_LOGO_BYTES = 1_048_576;
export const STAFF_ROLES = ["COOPERATIVE_ADMIN", "CLERK", "DRIVER"];

const COLOR_PATTERN = /^#[0-9a-f]{6}$/iu;
const PHONE_PATTERN = /^(?:09[0-9]{8}|0[2-7][0-9]{7})$/u;
const LOGO_TYPES = ["image/png", "image/jpeg"];

export const FIELD_MESSAGES = {
  name: "Ingresa un nombre de 2 a 120 caracteres.",
  phone:
    "Teléfono inválido: usa un celular 09XXXXXXXX o un fijo 0[2-7]XXXXXXX.",
  address: "La dirección admite hasta 200 caracteres.",
  description: "La descripción admite hasta 500 caracteres.",
  primaryColor: "Elige un color principal en formato #RRGGBB.",
  secondaryColor: "Elige un color secundario en formato #RRGGBB.",
  logo: "El logo debe ser una imagen PNG o JPEG de hasta 1 MB.",
};

export function isStaff(user) {
  return (
    STAFF_ROLES.includes(user?.role) && typeof user.cooperative_id === "string"
  );
}

export const validColor = (value) =>
  typeof value === "string" && COLOR_PATTERN.test(value);

/** Devuelve el primer campo inválido o null; replica las reglas del servidor. */
export function validateProfile(values) {
  const name = values.name.trim();
  if (name.length < 2 || name.length > 120) return "name";
  const phone = values.phone.replace(/[\s\-()]/gu, "");
  if (phone && !PHONE_PATTERN.test(phone)) return "phone";
  if (values.address.trim().length > 200) return "address";
  if (values.description.trim().length > 500) return "description";
  if (!validColor(values.primaryColor)) return "primaryColor";
  if (!validColor(values.secondaryColor)) return "secondaryColor";
  return null;
}

export function validateLogo(file) {
  return Boolean(
    file && LOGO_TYPES.includes(file.type) && file.size > 0 && file.size <= MAX_LOGO_BYTES,
  );
}

/** El servidor devuelve `profile.campo`; la vista usa el nombre del campo. */
export const fieldFromError = (error) =>
  typeof error?.field === "string" ? error.field.replace(/^profile\./u, "") : null;

export function logoSource(profile) {
  return profile?.hasLogo && Number.isSafeInteger(profile.logoVersion)
    ? `${LOGO_PATH}?v=${profile.logoVersion}`
    : null;
}

/** Identidad visual para el personal; null si no corresponde aplicarla. */
export function brandingFor(user, profile) {
  if (!isStaff(user) || typeof profile?.name !== "string") return null;
  return {
    name: profile.name,
    primaryColor: validColor(profile.primaryColor) ? profile.primaryColor : null,
    secondaryColor: validColor(profile.secondaryColor)
      ? profile.secondaryColor
      : null,
    logoSrc: logoSource(profile),
  };
}

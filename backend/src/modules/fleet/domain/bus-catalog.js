const KINDS = Object.freeze({ brands: 'BRAND', 'chassis-options': 'CHASSIS' });
class BusCatalogError extends Error {
  constructor(code = 'BUS_CATALOG_INVALID') {
    super(
      {
        BUS_CATALOG_INVALID: 'Revisa el catálogo y el nombre (entre 1 y 100 caracteres).',
        BUS_CATALOG_FORBIDDEN: 'No tienes permiso para gestionar este catálogo.',
        BUS_CATALOG_NOT_FOUND: 'La opción de catálogo no existe.',
        BUS_CATALOG_CONFLICT: 'Ya existe una opción con ese nombre en este catálogo.',
        BUS_CATALOG_UNAVAILABLE:
          'Elige una marca y una opción de chasis activas. Actualiza los catálogos; tus datos se conservaron.',
      }[code],
    );
    this.code = code;
    this.httpStatus =
      {
        BUS_CATALOG_FORBIDDEN: 403,
        BUS_CATALOG_NOT_FOUND: 404,
        BUS_CATALOG_CONFLICT: 409,
        BUS_CATALOG_UNAVAILABLE: 409,
      }[code] || 400;
  }
}
function requireValid(value) {
  if (!value) throw new BusCatalogError();
}
function kind(value) {
  requireValid(Object.hasOwn(KINDS, value));
  return KINDS[value];
}
function id(value) {
  requireValid(
    typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
  );
  return value.toLowerCase();
}
function data(input, partial = false) {
  requireValid(input && typeof input === 'object' && !Array.isArray(input));
  const keys = Object.keys(input);
  requireValid(
    keys.length && keys.every((key) => (partial ? ['name', 'status'] : ['name']).includes(key)),
  );
  const result = {};
  if (!partial || Object.hasOwn(input, 'name')) {
    requireValid(typeof input.name === 'string');
    result.name = input.name.trim().normalize('NFC');
    requireValid(
      result.name.length > 0 &&
        Array.from(result.name).length <= 100 &&
        !/[\p{Cc}\p{Cf}]/u.test(result.name),
    );
    result.nameKey = result.name.toLowerCase();
  }
  if (Object.hasOwn(input, 'status')) {
    requireValid(['ACTIVE', 'INACTIVE'].includes(input.status));
    result.status = input.status;
  }
  return result;
}
module.exports = { kind, id, data, BusCatalogError };

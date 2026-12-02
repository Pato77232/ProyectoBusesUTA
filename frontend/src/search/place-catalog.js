// CRF-000061: lugares del buscador público a partir del catálogo de cantones (C-17).
export const PLACES_PATH = '/api/v1/places';
export const MAX_SUGGESTIONS = 50;

export const ROUTE_MESSAGES = {
  'origin-missing': 'Elige el origen de la lista.',
  'destination-missing': 'Elige el destino de la lista.',
  'origin-unknown': 'Elige un origen de la lista de lugares.',
  'destination-unknown': 'Elige un destino de la lista de lugares.',
  same: 'El origen y el destino deben ser distintos.',
};

export const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/\s+/gu, ' ')
    .trim();

/** Convierte la respuesta de /places en lugares ordenados por nombre. */
export function placesFromCatalog(catalog) {
  if (!Array.isArray(catalog?.cantons) || !Array.isArray(catalog?.provinces))
    throw new Error('Catálogo de lugares inválido.');
  const provinces = new Map(catalog.provinces.map(({ code, name }) => [code, name]));
  return catalog.cantons
    .filter(({ code, name }) => typeof code === 'string' && typeof name === 'string')
    .map(({ code, name, route_name: routeName, province_code: provinceCode }) => {
      const value = typeof routeName === 'string' && routeName.trim() ? routeName : name;
      const province = provinces.get(provinceCode) ?? '';
      return { code, value, province, key: normalize(`${value} ${province}`) };
    })
    .sort((a, b) => a.value.localeCompare(b.value, 'es'));
}

/** Coincidencias por cantón o provincia; primero las que empiezan con el texto. */
export function filterPlaces(places, query, limit = MAX_SUGGESTIONS) {
  const text = normalize(query);
  if (!text) return places.slice(0, limit);
  const starts = [];
  const contains = [];
  for (const place of places) {
    if (normalize(place.value).startsWith(text)) starts.push(place);
    else if (place.key.includes(text)) contains.push(place);
  }
  return [...starts, ...contains].slice(0, limit);
}

/** Lugar del catálogo que corresponde exactamente al texto, o null. */
export function resolvePlace(places, text) {
  const wanted = normalize(text);
  return wanted ? (places.find((place) => normalize(place.value) === wanted) ?? null) : null;
}

/** Valida origen y destino; con catálogo exige lugares de la lista. Devuelve el error o null. */
export function validateRoute({ origin, destination }, places) {
  if (!normalize(origin)) return { field: 'origin', code: 'origin-missing' };
  if (!normalize(destination)) return { field: 'destination', code: 'destination-missing' };
  if (places) {
    if (!resolvePlace(places, origin)) return { field: 'origin', code: 'origin-unknown' };
    if (!resolvePlace(places, destination))
      return { field: 'destination', code: 'destination-unknown' };
  }
  if (normalize(origin) === normalize(destination)) return { field: 'destination', code: 'same' };
  return null;
}

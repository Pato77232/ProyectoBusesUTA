// CRF-000062: identidad de la cooperativa en cada resultado (foto del bus, logo o iniciales).
const IMAGE_PATHS = Object.freeze({
  BUS_PHOTO: 'bus-photo',
  COOPERATIVE_LOGO: 'cooperative-logo',
});
const IMAGE_URL =
  /^\/api\/v1\/trips\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(bus-photo|cooperative-logo)\?fromPosition=\d{1,3}&toPosition=\d{1,3}$/i;
const ALT_TEXT = Object.freeze({
  BUS_PHOTO: (name) => `Foto del bus de ${name}`,
  COOPERATIVE_LOGO: (name) => `Logo de ${name}`,
});
const IMAGE_SIZE = 64;
const MAX_INITIALS = 2;
// Palabras que no distinguen a una cooperativa de otra.
const GENERIC_WORDS = new Set([
  'cooperativa',
  'coop',
  'compania',
  'compañia',
  'transportes',
  'transporte',
  'de',
  'del',
  'la',
  'las',
  'los',
  'el',
  'y',
]);

/** Imagen segura del resultado: solo rutas de la API de viajes del mismo origen. */
export function identityImage(trip) {
  const image = trip?.image;
  const name = String(trip?.cooperativeName ?? '').trim();
  if (!image || !name || !Object.hasOwn(IMAGE_PATHS, image.kind)) return null;
  const match = typeof image.url === 'string' ? IMAGE_URL.exec(image.url) : null;
  if (!match || match[1] !== IMAGE_PATHS[image.kind]) return null;
  return { src: image.url, alt: ALT_TEXT[image.kind](name) };
}

/** Hasta dos iniciales del nombre, ignorando palabras genéricas como «Cooperativa». */
export function cooperativeInitials(name) {
  const words = String(name ?? '')
    .split(/[\s.\-_/]+/u)
    .filter((word) => /\p{L}|\p{N}/u.test(word));
  const distinctive = words.filter((word) => !GENERIC_WORDS.has(word.toLocaleLowerCase('es')));
  const chosen = (distinctive.length ? distinctive : words).slice(0, MAX_INITIALS);
  return chosen.map((word) => [...word][0].toLocaleUpperCase('es')).join('') || '?';
}

function initialsBadge(doc, name) {
  const badge = doc.createElement('span');
  badge.className = 'trip-identity-media trip-identity-initials';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = cooperativeInitials(name);
  return badge;
}

/** Bloque con la imagen (o iniciales), el nombre de la cooperativa y un detalle opcional. */
export function cooperativeIdentity(trip, detail = '', doc = globalThis.document) {
  const block = doc.createElement('div');
  block.className = 'trip-identity';
  const image = identityImage(trip);
  let media = initialsBadge(doc, trip.cooperativeName);
  if (image) {
    media = doc.createElement('img');
    media.className = 'trip-identity-media';
    Object.assign(media, { src: image.src, alt: image.alt, loading: 'lazy', decoding: 'async' });
    media.width = IMAGE_SIZE;
    media.height = IMAGE_SIZE;
    media.addEventListener('error', () => media.replaceWith(initialsBadge(doc, trip.cooperativeName)), {
      once: true,
    });
  }
  const text = doc.createElement('div');
  const name = doc.createElement('p');
  name.className = 'trip-identity-name';
  name.textContent = trip.cooperativeName;
  text.append(name);
  if (detail) {
    const extra = doc.createElement('p');
    extra.className = 'trip-identity-detail';
    extra.textContent = detail;
    text.append(extra);
  }
  block.append(media, text);
  return block;
}

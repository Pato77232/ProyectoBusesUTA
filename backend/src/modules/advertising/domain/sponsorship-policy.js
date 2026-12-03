class AdvertisingValidationError extends Error {
  constructor(message) {
    super(message);
    this.code = 'ADVERTISING_INVALID';
  }
}

function invalid(message) {
  throw new AdvertisingValidationError(message);
}

function routeKey(value) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > 100 ||
    /[\u0000-\u001f]/.test(value)
  )
    invalid('Indica un lugar válido para la ruta.');
  return value.trim().normalize('NFC').toLocaleLowerCase('es-EC');
}

function route(origin, destination) {
  const from = routeKey(origin);
  const to = routeKey(destination);
  if (from === to) invalid('El origen y el destino deben ser distintos.');
  return { origin: from, destination: to };
}

function localMonth(now) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) invalid('Fecha de referencia inválida.');
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  return `${parts.find((part) => part.type === 'year').value}-${parts.find((part) => part.type === 'month').value}`;
}

function canActivate({ quota, activeRoutes, origin, destination }) {
  if (!Number.isSafeInteger(quota) || quota < 0 || !Array.isArray(activeRoutes))
    invalid('El cupo o la lista de anuncios no son válidos.');
  const selected = route(origin, destination);
  if (
    activeRoutes.some((item) => {
      const current = route(item.origin, item.destination);
      return current.origin === selected.origin && current.destination === selected.destination;
    })
  )
    return 'ALREADY_ACTIVE';
  return activeRoutes.length < quota ? 'AVAILABLE' : 'QUOTA_FULL';
}

module.exports = { route, localMonth, canActivate };

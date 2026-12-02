const { parseScheduledInstant } = require('./scheduled-instant');
const { BusReplacementValidationError } = require('../errors/bus-replacement-errors');

const FIELDS = ['fromBusId', 'toBusId', 'effectiveFrom', 'reason'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REASON_LENGTH = 500;
// Margen para un instante enviado como «ahora» que llega unos segundos tarde.
const PAST_TOLERANCE_MS = 5 * 60_000;

function invalid(message) {
  throw new BusReplacementValidationError(message);
}

function busId(value, label) {
  if (typeof value !== 'string' || !UUID.test(value)) invalid(`Indica el ${label}.`);
  return value.toLowerCase();
}

function effectiveFrom(value, nowMs) {
  let instant;
  try {
    instant = parseScheduledInstant(value, 'effectiveFrom');
  } catch {
    invalid('Indica desde qué fecha y hora rige el reemplazo, con su zona horaria.');
  }
  if (instant < nowMs - PAST_TOLERANCE_MS) invalid('El reemplazo no puede regir desde el pasado.');
  return Math.max(instant, nowMs);
}

function reason(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) invalid('El motivo del reemplazo es obligatorio.');
  if (text.length > MAX_REASON_LENGTH)
    invalid(`El motivo admite hasta ${MAX_REASON_LENGTH} caracteres.`);
  return text;
}

// CRF-000049: valida la solicitud de reemplazo del bus averiado.
function createBusReplacementRequest(body, nowMs) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !FIELDS.includes(key))
  )
    invalid('La solicitud de reemplazo no es válida.');
  const request = {
    fromBusId: busId(body.fromBusId, 'bus averiado'),
    toBusId: busId(body.toBusId, 'bus de reemplazo'),
    effectiveFromMs: effectiveFrom(body.effectiveFrom, nowMs),
    reason: reason(body.reason),
  };
  if (request.fromBusId === request.toBusId)
    invalid('El bus de reemplazo debe ser distinto del bus averiado.');
  return Object.freeze(request);
}

module.exports = { createBusReplacementRequest, MAX_REASON_LENGTH };

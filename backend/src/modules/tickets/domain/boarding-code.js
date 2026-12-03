const TicketError = require('./ticket-error');

// CRF-000069: el QR contiene TRANSVIAJE:TICKET:<código> (BOLETOS-01); también se acepta el código.
const QR_PREFIX = 'TRANSVIAJE:TICKET:';
const CODE_PATTERN = /^[A-Z2-7]{26}$/;
const MAX_INPUT_LENGTH = 200;

/** Código del boleto a partir del texto leído o escrito; rechaza cualquier otro contenido. */
function boardingCode(input) {
  if (typeof input !== 'string' || input.length > MAX_INPUT_LENGTH)
    throw new TicketError('BOARDING_QR_INVALID');
  const text = input.trim().toUpperCase().replace(/\s+/gu, '');
  const code = text.startsWith(QR_PREFIX) ? text.slice(QR_PREFIX.length) : text;
  if (!CODE_PATTERN.test(code)) throw new TicketError('BOARDING_QR_INVALID');
  return code;
}

module.exports = { boardingCode };

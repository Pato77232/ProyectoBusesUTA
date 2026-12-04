const MESSAGES = Object.freeze({
  TICKET_QUERY_INVALID: [400, 'La reserva indicada no es válida.'],
  TICKET_NOT_FOUND: [404, 'No hay boletos disponibles para esta reserva.'],
  TICKET_UNAVAILABLE: [503, 'No se pudieron consultar los boletos en este momento.'],
  TICKET_INTEGRITY_ERROR: [500, 'No se pudieron emitir los boletos de esta reserva.'],
  GOOGLE_WALLET_DISABLED: [503, 'Google Wallet no está disponible en este momento.'],
  // CRF-000069: validación del QR al abordar.
  BOARDING_QR_INVALID: [400, 'Escanea el QR del boleto o escribe su código de 26 caracteres.'],
  BOARDING_TICKET_NOT_FOUND: [404, 'No hay un boleto válido de tu cooperativa con este código.'],
  BOARDING_FORBIDDEN: [403, 'Solo el personal de la cooperativa puede validar abordajes.'],
  // CRF-000030 T4: el chofer valida solo con su viaje en curso.
  BOARDING_TRIP_NOT_IN_PROGRESS: [409, 'Inicia tu viaje para validar el abordaje.'],
  // CRF-000030 T4: al finalizar el viaje se cierra el abordaje para todos.
  BOARDING_TRIP_FINISHED: [409, 'El viaje ya finalizó; no admite más abordajes.'],
  DRIVER_PASSENGER_MANIFEST_NOT_FOUND: [404, 'No se encontró el viaje asignado.'],
  // CRF-000030 T7: el reporte del viaje se genera al finalizarlo.
  DRIVER_TRIP_REPORT_NOT_FINISHED: [409, 'El reporte se genera al finalizar el viaje.'],
});

/** Error de Boletos con código y estado HTTP propios; los mensajes no exponen datos internos. */
class TicketError extends Error {
  constructor(code = 'TICKET_INTEGRITY_ERROR') {
    const safe = Object.hasOwn(MESSAGES, code) ? code : 'TICKET_INTEGRITY_ERROR';
    super(MESSAGES[safe][1]);
    this.name = 'TicketError';
    this.code = safe;
    this.httpStatus = MESSAGES[safe][0];
  }
}

module.exports = TicketError;

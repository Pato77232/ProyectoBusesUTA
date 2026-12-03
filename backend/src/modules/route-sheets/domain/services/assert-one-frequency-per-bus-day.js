// CRF-000043 (C-05): un bus cubre como máximo una frecuencia por día. El día es la
// fecha local de salida en Ecuador continental, así que una salida nocturna que
// llega al día siguiente pertenece a la fecha en que sale.
const { RouteProgrammingConflictError } = require('../errors/route-programming-errors');

const CONTINENTAL_OFFSET_MS = -5 * 60 * 60 * 1000;

function localDeparture(departureAt) {
  const iso = new Date(Date.parse(departureAt) + CONTINENTAL_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

function busDayConflict(date, first, second) {
  const [earlier, later] = [first.time, second.time].sort();
  return new RouteProgrammingConflictError(
    'ROUTE_BUS_DAY_CONFLICT',
    `Un bus solo puede cubrir una frecuencia por día: el ${date} tendría salidas a las ${earlier} y a las ${later}. Intercambia la unidad con otra celda de ese día.`,
  );
}

// Recibe las agendas por bus; ignora entradas mal formadas para que su propio
// validador explique el error de forma.
function assertOneFrequencyPerBusDay(agendas) {
  if (!Array.isArray(agendas)) return;
  for (const agenda of agendas) {
    const seen = new Map();
    const services = Array.isArray(agenda?.activities)
      ? agenda.activities.filter(
          (activity) =>
            activity?.kind === 'SERVICE' && Number.isFinite(Date.parse(activity.departureAt)),
        )
      : [];
    for (const service of services) {
      const departure = localDeparture(service.departureAt);
      const previous = seen.get(departure.date);
      if (previous) throw busDayConflict(departure.date, previous, departure);
      seen.set(departure.date, departure);
    }
  }
}

module.exports = assertOneFrequencyPerBusDay;

const { createDayCyclePeriod } = require('../value-objects/day-cycle-period');
const { RouteProgrammingConflictError } = require('../errors/route-programming-errors');
const DAY_MS = 86_400_000;

function conflict(message) {
  throw new RouteProgrammingConflictError('ROUTE_ROTATION_CONFLICT', message);
}

function validateDailyRotation(input) {
  const period = createDayCyclePeriod(input);
  const { rows } = input.rotationCalendar ?? {};
  const agendas = input.agendas;
  const busIds = agendas.map((a) => a.busId);
  const count = busIds.length;
  if (!Array.isArray(rows) || count !== period.cycleLengthDays || rows.length !== count)
    conflict('El calendario debe tener tantos días y posiciones como buses activos.');
  const commercial = rows.filter((r) => r.frequencyId !== null);
  if (!commercial.length) conflict('El grupo no tiene frecuencias registradas activas.');
  if (count < commercial.length + 2)
    conflict(
      `Faltan ${commercial.length + 2 - count} buses activos para cubrir las frecuencias y dos descansos.`,
    );
  if (
    new Set(busIds).size !== count ||
    new Set(commercial.map((r) => r.frequencyId)).size !== commercial.length
  )
    conflict('Hay buses o frecuencias repetidos en el calendario.');
  // CRF-000071 (excepción aprobada por el CCC): una fila no exige buses distintos a lo largo
  // del ciclo; sí exige un bus válido por día y la regla de un bus por día más abajo.
  for (const row of rows) {
    if (
      !Array.isArray(row.busIds) ||
      row.busIds.length !== count ||
      row.busIds.some((id) => !busIds.includes(id))
    )
      conflict('Cada posición debe tener un bus válido en cada día del ciclo.');
  }
  const required = new Set();
  for (let day = 0; day < count; day++) {
    if (new Set(rows.map((r) => r.busIds[day])).size !== count)
      conflict('Cada bus debe ocupar exactamente una posición al día.');
    const start = period.startMs + day * DAY_MS;
    for (const row of rows) {
      const agenda = agendas.find((a) => a.busId === row.busIds[day]);
      if (row.frequencyId === null) {
        if (
          !agenda.blocks.some(
            (b) =>
              b.kind === 'REST' &&
              Date.parse(b.startAt) === start &&
              Date.parse(b.endAt) === start + DAY_MS,
          )
        )
          conflict('Cada descanso debe ocupar el día completo indicado.');
      } else {
        const matches = agenda.activities.filter(
          (a) =>
            a.kind === 'SERVICE' &&
            a.frequencyId === row.frequencyId &&
            Date.parse(a.departureAt) >= start &&
            Date.parse(a.departureAt) < start + DAY_MS,
        );
        if (matches.length !== 1) conflict('Una salida del calendario está vacía o repetida.');
        const activity = matches[0];
        if (
          activity.preparationMinutes !== 0 ||
          !(Date.parse(activity.arrivalAt) > Date.parse(activity.departureAt))
        )
          conflict('Los horarios deben proceder de la frecuencia registrada.');
        const service = input.requiredServices.find(
          (s) =>
            s.id === activity.requiredServiceId &&
            s.frequencyId === activity.frequencyId &&
            s.departureAt === activity.departureAt,
        );
        if (!service || required.has(service.id))
          conflict('La cobertura comercial no coincide con el calendario.');
        required.add(service.id);
      }
    }
  }
  if (
    required.size !== input.requiredServices.length ||
    agendas.some(
      (a) =>
        a.activities.length + a.blocks.length !== count ||
        a.activities.some((v) => v.kind !== 'SERVICE') ||
        a.blocks.some((b) => b.kind !== 'REST'),
    )
  )
    conflict('El calendario solo admite una frecuencia o un descanso por bus y día.');
  return { ...input, startAt: period.startAt, endExclusive: period.endExclusive };
}

module.exports = validateDailyRotation;

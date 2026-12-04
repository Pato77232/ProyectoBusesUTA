// CRF-000043 (C-05): una hoja que ya usa el calendario diario no puede guardarse como
// programación manual (RN-30); así no se evita la regla de una frecuencia por bus y día.
const { RouteProgrammingConflictError } = require('../errors/route-programming-errors');

function assertRotationModeKept({ storedUsesCalendar, candidateUsesCalendar }) {
  if (storedUsesCalendar && !candidateUsesCalendar)
    throw new RouteProgrammingConflictError(
      'ROUTE_ROTATION_MODE_REQUIRED',
      'Esta hoja usa el calendario diario: no se puede guardar como programación manual. Ajusta el calendario; cada bus cubre una sola frecuencia o descanso por día.',
    );
}

module.exports = assertRotationModeKept;

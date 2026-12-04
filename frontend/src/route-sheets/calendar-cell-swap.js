export const BUS_DAY_RULE =
  "Un bus solo puede cubrir una frecuencia o un descanso por día.";

export const UNCOVERED_POSITION =
  "Cada posición del día debe tener una unidad: hay una posición sin cubrir.";

// CRF-000043 (C-05): cada unidad ocupa una sola celda por día y ninguna posición
// (frecuencia o descanso) queda sin cubrir.
export function assertOneUnitPerDay(calendar) {
  const days = calendar.rows[0]?.busIds.length ?? 0;
  for (let day = 0; day < days; day++) {
    const seen = new Set();
    for (const { busIds } of calendar.rows) {
      if (
        busIds.length !== days ||
        busIds[day] === null ||
        busIds[day] === undefined ||
        busIds[day] === ""
      )
        throw new RangeError(UNCOVERED_POSITION);
      if (seen.has(busIds[day]))
        throw new RangeError(
          `${BUS_DAY_RULE} Una unidad quedaría en dos celdas el mismo día.`,
        );
      seen.add(busIds[day]);
    }
  }
  return calendar;
}

export function swapCalendarBus(calendar, { row, day, unit }) {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(day) ||
    row < 0 ||
    row >= calendar.rows.length ||
    day < 0 ||
    day >= calendar.rows[row].busIds.length
  )
    throw new RangeError("La celda no pertenece al calendario.");

  const assignedUnit = calendar.rows[row].busIds[day];
  const matchingRows = calendar.rows.flatMap((entry, index) =>
    entry.busIds[day] === unit ? [index] : [],
  );
  if (assignedUnit === undefined || matchingRows.length !== 1)
    throw new RangeError(
      "La unidad elegida debe ocupar una sola celda ese día.",
    );

  const [otherRow] = matchingRows;
  if (row === otherRow) return calendar;
  // Al intercambiar se vuelve a comprobar la regla de una frecuencia por bus y día.
  return assertOneUnitPerDay({
    ...calendar,
    rows: calendar.rows.map((entry, index) => {
      if (index !== row && index !== otherRow) return entry;
      const busIds = [...entry.busIds];
      busIds[day] = index === row ? unit : assignedUnit;
      return { ...entry, busIds };
    }),
  });
}

// Explica el intercambio con la vista del calendario antes de aplicarlo.
export function describeCalendarSwap(view, { row, day, unit }) {
  const other = view.rows.findIndex(({ busIds }) => busIds[day] === unit);
  if (other < 0 || other === row) return "";
  const unitOf = (index) => view.rows[index].buses[day];
  return `Intercambio del ${view.days[day]}: la unidad ${unitOf(other)} pasa a «${view.rows[row].label}» y la unidad ${unitOf(row)} a «${view.rows[other].label}». ${BUS_DAY_RULE} Para guardar, cada unidad debe pasar una vez por cada fila del ciclo: si hace falta, repite el intercambio de estas unidades en otro día.`;
}

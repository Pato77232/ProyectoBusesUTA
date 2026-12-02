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
    throw new RangeError("La unidad elegida debe ocupar una sola celda ese día.");

  const [otherRow] = matchingRows;
  if (row === otherRow) return calendar;
  return {
    ...calendar,
    rows: calendar.rows.map((entry, index) => {
      if (index !== row && index !== otherRow) return entry;
      const busIds = [...entry.busIds];
      busIds[day] = index === row ? unit : assignedUnit;
      return { ...entry, busIds };
    }),
  };
}

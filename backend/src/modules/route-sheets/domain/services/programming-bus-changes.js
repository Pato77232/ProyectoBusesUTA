const CONTINENTAL_OFFSET_MS = 5 * 60 * 60 * 1000;

function* assignedCells(programming) {
  for (const agenda of programming?.agendas ?? []) {
    for (const service of agenda.activities) {
      if (service.kind === 'SERVICE')
        yield {
          kind: 'SERVICE',
          id: service.requiredServiceId,
          at: service.departureAt,
          busId: agenda.busId,
        };
    }
    for (const block of agenda.blocks) {
      if (block.kind === 'REST')
        yield { kind: 'REST', id: block.id, at: block.startAt, busId: agenda.busId };
    }
  }
}

function programmingBusChanges(previous, candidate) {
  const key = ({ kind, id, at }) => `${kind}:${id}:${Date.parse(at)}`;
  const previousBuses = new Map(
    Array.from(assignedCells(previous), (cell) => [key(cell), cell.busId]),
  );
  const changes = [];
  for (const cell of assignedCells(candidate)) {
    const previousBusId = previousBuses.get(key(cell));
    if (previousBusId && previousBusId !== cell.busId)
      changes.push({
        kind: cell.kind,
        cellId: cell.id,
        serviceDate: new Date(Date.parse(cell.at) - CONTINENTAL_OFFSET_MS)
          .toISOString()
          .slice(0, 10),
        previousBusId,
        newBusId: cell.busId,
      });
  }
  return changes;
}

module.exports = programmingBusChanges;

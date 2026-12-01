// Estado del borrador: seleccionar un grupo no modifica todavía su oferta ni su tipo.
export function createSeatSelection(layout, initialTypes) {
  let activeTypes;
  const knownTypes = new Map();
  const selected = new Set();
  function replaceTypes(types) {
    const next = new Map(
      types
        .filter((type) => !type.status || type.status === 'ACTIVE')
        .map((type) => [type.id, { ...type }]),
    );
    if (![...next.values()].some((type) => type.systemCode === 'NORMAL'))
      throw new Error('El catálogo necesita un tipo Normal activo.');
    activeTypes = next;
    for (const [id, type] of next) knownTypes.set(id, type);
  }
  replaceTypes(initialTypes);
  const defaultId = [...activeTypes.values()].find((type) => type.systemCode === 'NORMAL').id;
  const seats = new Map(
    layout.decks.flatMap((deck) =>
      deck.elements
        .filter((element) => element.kind === 'SEAT')
        .map((element) => [
          element.key,
          {
            key: element.key,
            label: element.label,
            deck: deck.number,
            typeId: defaultId,
            disabled: false,
            accessible: false,
          },
        ]),
    ),
  );
  function chosen() {
    if (!selected.size) throw new Error('Selecciona al menos un asiento.');
    return [...selected].map((key) => seats.get(key));
  }
  function ordinary(entries) {
    if (entries.some((seat) => seat.accessible))
      throw new Error('Quita primero la marca accesible de esas posiciones.');
  }
  return {
    toggle(key) {
      if (!seats.has(key)) throw new Error('La posición no es un asiento de esta plantilla.');
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
    },
    selectAll(deckNumber) {
      for (const seat of seats.values())
        if (deckNumber === undefined || seat.deck === deckNumber) selected.add(seat.key);
    },
    clear() {
      selected.clear();
    },
    applyType(id) {
      const entries = chosen();
      ordinary(entries);
      if (!activeTypes.has(id)) throw new Error('Elige un tipo activo del catálogo actualizado.');
      for (const seat of entries) seat.typeId = id;
      return entries.length;
    },
    setDisabled(value) {
      const entries = chosen();
      if (!value) ordinary(entries);
      for (const seat of entries) seat.disabled = value;
      return entries.length;
    },
    setAccessible(value) {
      const entries = chosen();
      for (const seat of entries) seat.accessible = value;
      return entries.length;
    },
    replaceTypes,
    types: () => [...activeTypes.values()].map((type) => ({ ...type })),
    snapshot() {
      return [...seats.values()].map((seat) => ({
        ...seat,
        selected: selected.has(seat.key),
        type: { ...knownTypes.get(seat.typeId) },
        unavailable: !seat.accessible && !activeTypes.has(seat.typeId),
        offered: !seat.disabled && !seat.accessible,
      }));
    },
    hasChanges: () =>
      selected.size > 0 ||
      [...seats.values()].some(
        (seat) => seat.typeId !== defaultId || seat.disabled || seat.accessible,
      ),
    data() {
      const all = [...seats.values()];
      if (all.some((seat) => !seat.accessible && !activeTypes.has(seat.typeId)))
        throw new Error(
          'Hay asientos con un tipo inactivo. Selecciónalos y aplica un tipo activo.',
        );
      if (!all.some((seat) => !seat.disabled && !seat.accessible))
        throw new Error('Debes dejar al menos un asiento ofrecido para registrar el bus.');
      return {
        disabledSeatKeys: all.filter((seat) => seat.disabled).map((seat) => seat.key),
        accessibleSeatKeys: all.filter((seat) => seat.accessible).map((seat) => seat.key),
        seatTypeAssignments: all
          .filter((seat) => !seat.accessible)
          .map((seat) => ({ layoutSeatKey: seat.key, seatTypeId: seat.typeId })),
      };
    },
  };
}

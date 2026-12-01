const clone = (value) => JSON.parse(JSON.stringify(value));
export const ELEMENT_NAMES = {
  SEAT: "Asiento",
  AISLE: "Pasillo",
  EMPTY: "Hueco",
  BATHROOM: "Baño",
  STAIRS: "Escalera",
  MINIBAR: "Minibar",
  LUGGAGE: "Equipaje",
};
export function blankLayout(rows = 8, floors = 1) {
  if (
    !Number.isInteger(rows) ||
    rows < 1 ||
    rows > 30 ||
    ![1, 2].includes(floors)
  )
    throw new Error("Usa de 1 a 30 filas y uno o dos pisos.");
  return {
    name: "",
    decks: Array.from({ length: floors }, (_, index) => {
      const number = floors - index;
      return {
        number,
        rows,
        columns: 5,
        elements: [
          ...Array.from({ length: rows }, (_, row) => ({
            key: `aisle-${number}-${row}`,
            kind: "AISLE",
            row,
            column: 2,
            rowSpan: 1,
            columnSpan: 1,
          })),
          {
            key: `first-${number}`,
            kind: "SEAT",
            row: 0,
            column: 0,
            rowSpan: 1,
            columnSpan: 1,
            label: index + 1,
            category: "NORMAL",
          },
        ],
      };
    }),
  };
}
export function createLayoutEditor(initial) {
  let value = clone(initial);
  let serial = 0;
  const floor = (number) => {
    const deck = value.decks.find((entry) => entry.number === number);
    if (!deck) throw new Error("El piso no existe.");
    return deck;
  };
  function cell(number, row, column) {
    const deck = floor(number);
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(column) ||
      row < 0 ||
      row >= deck.rows ||
      column < 0 ||
      column >= 5
    )
      throw new Error("La posición está fuera de la cuadrícula.");
    return deck.elements.find(
      (e) =>
        row >= e.row &&
        row < e.row + e.rowSpan &&
        column >= e.column &&
        column < e.column + e.columnSpan,
    );
  }
  const seats = () =>
    value.decks.flatMap((deck) =>
      deck.elements.filter((e) => e.kind === "SEAT"),
    );
  function seatPosition(deck, row, column) {
    if (column === 2 && row !== deck.rows - 1)
      throw new Error("El asiento central solo se permite en la última fila.");
  }
  return {
    snapshot: () => clone(value),
    replace(layout) {
      value = clone(layout);
    },
    element: (number, row, column) => clone(cell(number, row, column) || null),
    place(number, row, column, kind) {
      if (!ELEMENT_NAMES[kind]) throw new Error("Elige un elemento válido.");
      const deck = floor(number);
      const current = cell(number, row, column);
      if (kind === "SEAT") seatPosition(deck, row, column);
      if (current?.rowSpan > 1 || current?.columnSpan > 1)
        throw new Error("Quita primero el servicio que ocupa varias celdas.");
      const label =
        current?.kind === "SEAT"
          ? current.label
          : Math.max(0, ...seats().map((e) => e.label)) + 1;
      const usedKeys = new Set(
        value.decks.flatMap((deck) =>
          deck.elements.map((element) => element.key),
        ),
      );
      let key = current?.key;
      if (!key) {
        do {
          key = `new-${number}-${++serial}-${row}-${column}`;
        } while (usedKeys.has(key));
      }
      deck.elements = deck.elements.filter((e) => e !== current);
      deck.elements.push({
        key,
        kind,
        row,
        column,
        rowSpan: 1,
        columnSpan: 1,
        ...(kind === "SEAT" && { label, category: "NORMAL" }),
      });
    },
    remove(number, row, column) {
      const deck = floor(number);
      const current = cell(number, row, column);
      deck.elements = deck.elements.filter((e) => e !== current);
    },
    move(source, target) {
      const origin = floor(source.deck);
      const destination = floor(target.deck);
      const element = cell(source.deck, source.row, source.column);
      if (!element) throw new Error("Selecciona un elemento para mover.");
      const occupied = cell(target.deck, target.row, target.column);
      if (occupied === element) return;
      if (occupied && occupied.kind !== "EMPTY" && occupied.kind !== "AISLE")
        throw new Error("El destino está ocupado. Quita su elemento primero.");
      if (element.kind === "SEAT")
        seatPosition(destination, target.row, target.column);
      if (
        target.row + element.rowSpan > destination.rows ||
        target.column + element.columnSpan > 5
      )
        throw new Error("El elemento no cabe en el destino.");
      for (let r = target.row; r < target.row + element.rowSpan; r++) {
        for (
          let c = target.column;
          c < target.column + element.columnSpan;
          c++
        ) {
          const overlap = cell(target.deck, r, c);
          if (
            overlap &&
            overlap !== element &&
            (!["EMPTY", "AISLE"].includes(overlap.kind) ||
              overlap.rowSpan !== 1 ||
              overlap.columnSpan !== 1)
          )
            throw new Error("El destino está ocupado.");
        }
      }
      origin.elements = origin.elements.filter((e) => e !== element);
      destination.elements = destination.elements.filter(
        (e) =>
          !(
            e.row >= target.row &&
            e.row < target.row + element.rowSpan &&
            e.column >= target.column &&
            e.column < target.column + element.columnSpan
          ),
      );
      destination.elements.push({
        ...element,
        row: target.row,
        column: target.column,
      });
    },
    renumber(number, row, column, label) {
      const selected = cell(number, row, column);
      if (selected?.kind !== "SEAT")
        throw new Error("Selecciona un asiento para renumerar.");
      if (!Number.isSafeInteger(label) || label < 1 || label > seats().length)
        throw new Error("Usa un número entre 1 y la cantidad de asientos.");
      const other = seats().find((seat) => seat.label === label);
      if (other && other !== selected) other.label = selected.label;
      selected.label = label;
    },
    renumberAll() {
      let label = 1;
      for (const deck of value.decks) {
        for (const element of [...deck.elements].sort(
          (a, b) => a.row - b.row || a.column - b.column,
        ))
          if (element.kind === "SEAT") element.label = label++;
      }
    },
  };
}

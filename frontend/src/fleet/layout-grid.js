import { ELEMENT_NAMES } from "./layout-editor-state.js";
export function renderLayoutGrid(
  container,
  layout,
  { onSelect, selected } = {},
) {
  container.replaceChildren();
  for (const deck of layout.decks) {
    const section = document.createElement("section");
    section.className = "layout-deck";
    const heading = document.createElement("h3");
    heading.textContent = `Piso ${deck.number} · Frente ↑`;
    const windows = document.createElement("p");
    windows.className = "layout-windows";
    windows.textContent = "Ventanas a la izquierda y a la derecha";
    const grid = document.createElement("div");
    grid.className = "layout-grid";
    grid.setAttribute("aria-label", `Distribución del piso ${deck.number}`);
    for (let row = 0; row < deck.rows; row++) {
      for (let column = 0; column < deck.columns; column++) {
        const element = deck.elements.find(
          (e) =>
            row >= e.row &&
            row < e.row + e.rowSpan &&
            column >= e.column &&
            column < e.column + e.columnSpan,
        );
        if (element && (element.row !== row || element.column !== column))
          continue;
        const cell = document.createElement(onSelect ? "button" : "div");
        if (onSelect) cell.type = "button";
        cell.className = "layout-cell";
        cell.dataset.kind = element?.kind || "EMPTY";
        cell.dataset.deck = deck.number;
        cell.dataset.row = row;
        cell.dataset.column = column;
        const name =
          element?.kind === "SEAT"
            ? `Asiento ${element.label}`
            : ELEMENT_NAMES[element?.kind] || "Hueco";
        cell.textContent = name;
        cell.setAttribute(
          "aria-label",
          `${name}, piso ${deck.number}, fila ${row + 1}, columna ${column + 1}`,
        );
        cell.style.gridRow = `${row + 1} / span ${element?.rowSpan || 1}`;
        cell.style.gridColumn = `${column + 1} / span ${element?.columnSpan || 1}`;
        if (onSelect) {
          cell.setAttribute(
            "aria-pressed",
            String(
              selected?.deck === deck.number &&
                selected?.row === row &&
                selected?.column === column,
            ),
          );
          cell.addEventListener("click", () =>
            onSelect({ deck: deck.number, row, column }),
          );
        }
        grid.append(cell);
      }
    }
    section.append(heading, windows, grid);
    container.append(section);
  }
}

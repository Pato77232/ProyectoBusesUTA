import { createLayoutEditor } from "./layout-editor-state.js";
import { renderLayoutGrid } from "./layout-grid.js";
export function mountLayoutEditor(container, layout, onChange = () => {}) {
  const state = createLayoutEditor(layout);
  let selected = null;
  let moving = null;
  container.innerHTML = `<p>Selecciona una celda y elige una acción. Para mover, selecciona el origen, pulsa «Mover» y elige el destino. En la última fila puedes ocupar el centro con un quinto asiento.</p>
    <div class="layout-toolbar">
      <label>Elemento<select class="form-select" data-tool><option value="SEAT">Asiento</option><option value="AISLE">Pasillo</option><option value="EMPTY">Hueco</option><option value="BATHROOM">Baño</option><option value="STAIRS">Escalera</option><option value="MINIBAR">Minibar</option><option value="LUGGAGE">Equipaje</option></select></label>
      <button type="button" class="btn btn-dark" data-action="place">Colocar en selección</button>
      <button type="button" class="btn btn-outline-dark" data-action="remove">Quitar</button>
      <button type="button" class="btn btn-outline-dark" data-action="move">Mover</button>
      <button type="button" class="btn btn-outline-dark" data-action="cancel">Cancelar movimiento</button>
      <label>Número de asiento<input class="form-control" data-label type="number" min="1" step="1"></label>
      <button type="button" class="btn btn-outline-dark" data-action="label">Aplicar número</button>
      <button type="button" class="btn btn-outline-dark" data-action="all">Renumerar todos</button>
    </div><p data-feedback role="status" aria-live="polite"></p><div data-grid></div>`;
  const grid = container.querySelector("[data-grid]");
  const feedback = container.querySelector("[data-feedback]");
  function render(focus = false) {
    renderLayoutGrid(grid, state.snapshot(), {
      selected,
      onSelect(position) {
        if (moving) {
          try {
            state.move(moving, position);
            moving = null;
            onChange();
            feedback.textContent = "Elemento movido.";
          } catch (error) {
            feedback.textContent = error.message;
          }
        }
        selected = position;
        const element = state.element(
          position.deck,
          position.row,
          position.column,
        );
        container.querySelector("[data-label]").value = element?.label || "";
        render(true);
      },
    });
    for (const button of container.querySelectorAll("[data-action]"))
      button.disabled =
        !selected && !["all", "cancel"].includes(button.dataset.action);
    if (focus && selected)
      grid
        .querySelector(
          `[data-deck="${selected.deck}"][data-row="${selected.row}"][data-column="${selected.column}"]`,
        )
        ?.focus();
  }
  container.onkeydown = (event) => {
    if (event.key === "Escape") {
      moving = null;
      feedback.textContent = "Movimiento cancelado.";
    }
  };
  for (const button of container.querySelectorAll("[data-action]"))
    button.addEventListener("click", () => {
      try {
        const action = button.dataset.action;
        if (action === "move") {
          moving = { ...selected };
          feedback.textContent = "Elige la celda de destino. Escape cancela.";
          return;
        }
        if (action === "cancel") {
          moving = null;
          feedback.textContent = "Movimiento cancelado.";
          return;
        }
        if (action === "all") state.renumberAll();
        else if (action === "place")
          state.place(
            selected.deck,
            selected.row,
            selected.column,
            container.querySelector("[data-tool]").value,
          );
        else if (action === "remove")
          state.remove(selected.deck, selected.row, selected.column);
        else if (action === "label")
          state.renumber(
            selected.deck,
            selected.row,
            selected.column,
            Number(container.querySelector("[data-label]").value),
          );
        moving = null;
        onChange();
        feedback.textContent = "Diseño actualizado. Guarda para conservarlo.";
        render();
      } catch (error) {
        feedback.textContent = error.message;
      }
    });
  render();
  return {
    data: () => state.snapshot(),
    renumberAll: () => {
      state.renumberAll();
      render();
    },
  };
}

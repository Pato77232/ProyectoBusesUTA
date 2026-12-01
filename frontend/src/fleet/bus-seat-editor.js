import { createSeatSelection } from './bus-seat-selection.js';
import { typeLabel } from './seat-types.js';
const SERVICES = {
  BATHROOM: 'Baño',
  MINIBAR: 'Minibar',
  STAIRS: 'Escalera',
  LUGGAGE: 'Equipaje',
  AISLE: '',
};
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}
export function mountSeatEditor(container, { layout, seatTypes }) {
  const state = createSeatSelection(layout, seatTypes);
  const buttons = new Map();
  const needsSelection = [];
  container.replaceChildren();
  container.append(node('h3', 'Selecciona y configura tus asientos'));
  container.append(
    node(
      'p',
      'Selecciona varios asientos en uno o varios pisos. Después aplica un tipo o indica cuáles no se venderán. Los cambios se guardan al registrar el bus.',
      'field-hint',
    ),
  );
  const toolbar = node('div', undefined, 'seat-batch-toolbar');
  const typeLabelElement = node('label', 'Tipo a aplicar');
  typeLabelElement.htmlFor = 'batch-seat-type';
  const typeSelect = node('select', undefined, 'form-select');
  typeSelect.id = 'batch-seat-type';
  const count = node('p', undefined, 'field-hint');
  count.id = 'seat-selection-count';
  count.setAttribute('role', 'status');
  count.setAttribute('aria-live', 'polite');
  const feedback = node('p', undefined, 'field-hint');
  feedback.id = 'seat-batch-feedback';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');
  function action(id, label, work, selectionRequired = true) {
    const button = node('button', label, 'btn btn-outline-dark');
    button.type = 'button';
    button.id = id;
    if (selectionRequired) needsSelection.push(button);
    button.addEventListener('click', () => {
      try {
        const message = work();
        render();
        feedback.textContent = message || '';
        feedback.dataset.tone = 'info';
      } catch (error) {
        feedback.textContent = error.message;
        feedback.dataset.tone = 'error';
      }
    });
    return button;
  }
  const apply = action('apply-seat-type', 'Aplicar tipo', () => {
    const total = state.applyType(typeSelect.value);
    return `Tipo aplicado a ${total} asientos. La selección se conserva.`;
  });
  apply.className = 'btn btn-dark';
  const typeRow = node('div', undefined, 'seat-batch-actions');
  typeRow.append(typeSelect, apply);
  const availability = node('div', undefined, 'seat-batch-actions');
  availability.append(
    action(
      'exclude-selected-seats',
      'No vender seleccionados',
      () => `${state.setDisabled(true)} posiciones marcadas como no ofrecidas.`,
    ),
    action(
      'offer-selected-seats',
      'Volver a ofrecer',
      () => `${state.setDisabled(false)} asientos volverán a ofrecerse.`,
    ),
  );
  const selectionActions = node('div', undefined, 'seat-batch-actions');
  selectionActions.append(
    action(
      'select-all-seats',
      'Seleccionar todos',
      () => {
        state.selectAll();
        return 'Todos los asientos seleccionados.';
      },
      false,
    ),
    action(
      'clear-seat-selection',
      'Limpiar selección',
      () => {
        state.clear();
        return 'Selección limpia; la configuración se conserva.';
      },
      false,
    ),
  );
  const accessibility = node('details');
  accessibility.append(node('summary', 'Configurar espacios accesibles'));
  accessibility.append(
    node(
      'p',
      'Las posiciones accesibles no se venden automáticamente y no reciben tipo comercial.',
      'field-hint',
    ),
  );
  const accessibleActions = node('div', undefined, 'seat-batch-actions');
  accessibleActions.append(
    action(
      'mark-selected-accessible',
      'Marcar accesibles',
      () => `${state.setAccessible(true)} posiciones marcadas como accesibles.`,
    ),
    action(
      'unmark-selected-accessible',
      'Quitar marca accesible',
      () => `${state.setAccessible(false)} posiciones vuelven a ser asientos ordinarios.`,
    ),
  );
  accessibility.append(accessibleActions);
  toolbar.append(
    typeLabelElement,
    typeRow,
    availability,
    selectionActions,
    count,
    feedback,
    accessibility,
  );
  container.append(toolbar);
  const legend = node('ul', undefined, 'seat-batch-legend');
  legend.setAttribute('aria-label', 'Tipos y colores de asiento');
  container.append(legend);
  function renderTypes() {
    const previous = typeSelect.value;
    typeSelect.replaceChildren();
    legend.replaceChildren();
    for (const type of state.types()) {
      typeSelect.add(new Option(typeLabel(type), type.id));
      const item = node('li');
      const swatch = node('span', undefined, 'seat-type-swatch');
      swatch.style.backgroundColor = type.color;
      swatch.setAttribute('aria-hidden', 'true');
      item.append(swatch, node('span', type.name));
      legend.append(item);
    }
    if (state.types().some((type) => type.id === previous)) typeSelect.value = previous;
  }
  for (const deck of layout.decks) {
    const section = node('section', undefined, 'seat-batch-deck');
    const heading = node('h4', `Piso ${deck.number}`);
    heading.id = `batch-deck-${deck.number}`;
    section.setAttribute('aria-labelledby', heading.id);
    section.append(
      heading,
      action(
        `select-deck-${deck.number}`,
        `Seleccionar piso ${deck.number}`,
        () => {
          state.selectAll(deck.number);
          return `Piso ${deck.number} añadido a la selección.`;
        },
        false,
      ),
    );
    const grid = node('div', undefined, 'seat-batch-grid');
    grid.style.gridTemplateColumns = `repeat(${deck.columns}, minmax(0, 1fr))`;
    for (const element of deck.elements) {
      let cell;
      if (element.kind === 'SEAT') {
        cell = node('button', undefined, 'seat-batch-seat');
        cell.type = 'button';
        cell.dataset.seatKey = element.key;
        cell.addEventListener('click', () => {
          state.toggle(element.key);
          render();
          feedback.textContent = '';
        });
        buttons.set(element.key, cell);
      } else {
        cell = node(
          'div',
          SERVICES[element.kind] || '',
          `seat-batch-service ${element.kind === 'AISLE' ? 'seat-batch-aisle' : ''}`,
        );
        cell.setAttribute('aria-hidden', 'true');
      }
      cell.style.gridRow = `${element.row + 1} / span ${element.rowSpan}`;
      cell.style.gridColumn = `${element.column + 1} / span ${element.columnSpan}`;
      grid.append(cell);
    }
    section.append(grid);
    container.append(section);
  }
  function render() {
    const seats = state.snapshot();
    const selected = seats.filter((seat) => seat.selected).length;
    count.textContent = `${selected} ${selected === 1 ? 'seleccionado' : 'seleccionados'} · Se venderán ${seats.filter((seat) => seat.offered).length} de ${seats.length} posiciones.`;
    for (const button of needsSelection) button.disabled = selected === 0;
    for (const seat of seats) {
      const button = buttons.get(seat.key);
      const name = seat.accessible
        ? 'Accesible'
        : seat.unavailable
          ? `${seat.type.name} (inactivo)`
          : seat.type.name;
      const status = seat.accessible
        ? 'Espacio accesible'
        : seat.disabled
          ? 'No se vende'
          : 'Se ofrece';
      button.setAttribute('aria-pressed', String(seat.selected));
      button.setAttribute(
        'aria-label',
        `Asiento ${seat.label}, piso ${seat.deck}, ${name}, ${status}`,
      );
      button.dataset.offered = String(seat.offered);
      button.dataset.accessible = String(seat.accessible);
      button.dataset.unavailable = String(seat.unavailable);
      const swatch = node('span', undefined, 'seat-type-swatch');
      swatch.style.backgroundColor = seat.accessible ? '#E8E8E8' : seat.type.color;
      swatch.setAttribute('aria-hidden', 'true');
      button.replaceChildren(
        node('strong', String(seat.label)),
        swatch,
        node('small', name),
        node('small', status),
      );
    }
  }
  renderTypes();
  render();
  return {
    data: () => state.data(),
    hasChanges: () => state.hasChanges(),
    replaceSeatTypes(types) {
      state.replaceTypes(types);
      renderTypes();
      render();
      feedback.textContent =
        'Catálogo actualizado; la selección y la configuración se conservaron.';
    },
  };
}

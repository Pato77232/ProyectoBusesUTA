// CRF-000064: «Mostrar más» despliega los datos públicos del bus sin recargar los resultados.
const SHOW = 'Mostrar más';
const HIDE = 'Mostrar menos';
const LOADING = 'Cargando los datos del bus…';
const FAILED = 'No pudimos cargar los datos del bus. Pulsa «Mostrar más» para reintentar.';
let sequence = 0;

export function busDetailsPath(trip) {
  const segment = new URLSearchParams({
    fromPosition: String(trip.fromPosition),
    toPosition: String(trip.toPosition),
  });
  return `/api/v1/trips/${encodeURIComponent(trip.tripId)}/bus?${segment}`;
}

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '');
const positive = (value) => Number.isSafeInteger(value) && value > 0;

function layoutText(layout) {
  if (text(layout?.name)) return text(layout.name);
  const floors = positive(layout?.decks) ? (layout.decks === 1 ? 'Un piso' : `${layout.decks} pisos`) : '';
  return [floors, text(layout?.arrangement)].filter(Boolean).join(' ');
}

/** Filas visibles del detalle; los datos opcionales vacíos no se muestran. */
export function busDetailRows(response) {
  const bus = response?.bus;
  if (!positive(bus?.unitNumber) || !positive(bus.capacity) || !text(bus.bodyworkBrand) || !text(bus.color))
    throw new Error('Detalle del bus inválido.');
  return [
    ['Número de unidad', String(bus.unitNumber)],
    ['Carrocería', text(bus.bodyworkBrand)],
    ['Chasis', text(bus.chassisOption)],
    ['Color', text(bus.color)],
    ['Capacidad', `${bus.capacity} asientos`],
    ['Distribución', layoutText(bus.seatLayout)],
  ].filter(([, value]) => value);
}

function detailList(doc, rows) {
  const list = doc.createElement('dl');
  list.className = 'bus-details-list';
  for (const [label, value] of rows) {
    const term = doc.createElement('dt');
    term.textContent = label;
    const definition = doc.createElement('dd');
    definition.textContent = value;
    list.append(term, definition);
  }
  return list;
}

function message(doc, content, className) {
  const paragraph = doc.createElement('p');
  paragraph.className = className;
  paragraph.textContent = content;
  return paragraph;
}

/** Botón y región desplegable del detalle del bus de un resultado. */
export function busDetails(trip, { client, doc = globalThis.document }) {
  sequence += 1;
  const block = doc.createElement('div');
  block.className = 'bus-details';
  const region = doc.createElement('div');
  region.id = `bus-details-${sequence}`;
  region.className = 'bus-details-region';
  region.hidden = true;
  region.setAttribute('aria-live', 'polite');
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-outline-dark btn-sm bus-details-toggle';
  button.textContent = SHOW;
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', region.id);
  let state = 'idle';

  async function load() {
    state = 'loading';
    region.setAttribute('aria-busy', 'true');
    region.replaceChildren(message(doc, LOADING, 'bus-details-status'));
    try {
      const rows = busDetailRows(await client.request(busDetailsPath(trip)));
      region.replaceChildren(detailList(doc, rows));
      state = 'loaded';
    } catch {
      region.replaceChildren(message(doc, FAILED, 'bus-details-error'));
      state = 'idle';
    } finally {
      region.setAttribute('aria-busy', 'false');
    }
  }

  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? HIDE : SHOW;
    region.hidden = !expanded;
    if (expanded && state === 'idle') load();
  });
  block.append(button, region);
  return block;
}

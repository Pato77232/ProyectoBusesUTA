import {
  createDraft,
  segments,
  editField,
  addStop,
  editStop,
  moveStop,
  removeStop,
  clearStops,
  editPrice,
  reviewDraft,
} from './frequency-form.js';
import { mountPlaceFields } from './place-fields.js';

export function mountFrequencyForm(form, { connected = false, onValid, places = false } = {}) {
  const document = form.ownerDocument;
  let draft = createDraft();
  const find = (id) => form.querySelector(`#${id}`);
  const group = find('bus_group_id');
  group.closest('div').hidden = !connected;
  group.disabled = !connected;
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function field(id, text, value, hint) {
    const wrap = element('div');
    const label = element('label', text, 'form-label');
    label.htmlFor = id;
    const input = element('input', null, 'form-control');
    input.id = id;
    input.name = id;
    input.value = value;
    input.required = true;
    input.setAttribute('aria-describedby', `${hint} ${id}-error`);
    const error = element('p', null, 'field-error');
    error.id = `${id}-error`;
    error.hidden = true;
    wrap.append(label, input, error);
    return { wrap, input };
  }
  if (connected) {
    const departure = find('departure_time');
    const extra = field(
      'arrival_time',
      'Hora de llegada al destino',
      '',
      'stops-hint',
    );
    extra.input.type = 'time';
    departure.closest('div').after(extra.wrap);
  }
  const locationFields = places ? ['origin', 'destination'].map((id) => mountPlaceFields(find(id))) : [];
  let placeCatalog;
  const stopFields = new Map();
  const control = (id) => {
    const fields = stopFields.get(id) ?? locationFields.find((item) => item.id === id);
    return fields ? (fields.control.disabled ? fields.provinceControl : fields.control) : find(id);
  };
  function clearErrors() {
    form
      .querySelectorAll('[aria-invalid]')
      .forEach((node) => node.removeAttribute('aria-invalid'));
    form.querySelectorAll('.field-error').forEach((node) => {
      node.hidden = true;
      node.textContent = '';
    });
    find('review-status').textContent = connected
      ? 'Los datos han cambiado. Revisa el recorrido antes de crear la frecuencia.'
      : 'Los datos han cambiado. Revísalos de nuevo; todavía no se guardan.';
  }
  function renderPrices() {
    const list = find('price-list');
    list.replaceChildren();
    segments(draft).forEach((segment, index) => {
      const { wrap, input } = field(
        `price-${index}`,
        `${segment.from || 'Origen pendiente'} → ${segment.to || 'Destino pendiente'} (USD)`,
        draft.prices[segment.key] ?? '',
        'prices-hint',
      );
      wrap.className = 'frequency-price';
      input.inputMode = 'decimal';
      input.addEventListener('input', () => {
        draft = editPrice(draft, segment.key, input.value);
        clearErrors();
      });
      list.append(wrap);
    });
  }
  function renderStops() {
    const list = find('stop-list');
    list.replaceChildren();
    stopFields.clear();
    draft.stops.forEach((stop, index) => {
      const item = element('li', null, 'frequency-stop');
      const { wrap, input } = field(
        stop.id,
        `Parada ${index + 1}`,
        stop.value,
        'stops-hint',
      );
      item.append(wrap);
      list.append(item);
      if (places) {
        const picker = mountPlaceFields(input);
        stopFields.set(stop.id, picker);
        if (placeCatalog) picker.setPlaces(placeCatalog, stop.cantonCode ?? '');
      }
      input.addEventListener('input', () => {
        draft = editStop(draft, stop.id, input.value, stopFields.get(stop.id)?.code());
        clearErrors();
        renderPrices();
      });
      if (connected)
        for (const [kind, label] of [
          ['arrival', 'Llegada'],
          ['departure', 'Salida'],
        ]) {
          const time = field(
            `${kind}-${stop.id}`,
            `${label} de parada ${index + 1}`,
            stop[`${kind}_time`] || '',
            'stops-hint',
          );
          time.input.type = 'time';
          time.input.addEventListener('input', () => {
            draft = {
              ...draft,
              stops: draft.stops.map((item) =>
                item.id === stop.id
                  ? { ...item, [`${kind}_time`]: time.input.value }
                  : item,
              ),
            };
            clearErrors();
          });
          item.append(time.wrap);
        }
      const actions = element('div', null, 'frequency-stop-actions');
      for (const [text, direction] of [
        ['Subir', -1],
        ['Bajar', 1],
        ['Quitar', 0],
      ]) {
        const button = element('button', text, 'btn btn-outline-dark');
        button.type = 'button';
        button.setAttribute('aria-label', `${text} parada ${index + 1}`);
        button.disabled =
          (direction === -1 && index === 0) ||
          (direction === 1 && index === draft.stops.length - 1);
        button.addEventListener('click', () => {
          draft = direction
            ? moveStop(draft, stop.id, direction)
            : removeStop(draft, stop.id);
          clearErrors();
          renderStops();
          renderPrices();
          const focusId = direction
            ? stop.id
            : draft.stops[Math.min(index, draft.stops.length - 1)]?.id;
          (focusId ? control(focusId) : find('add-stop')).focus();
          find('stop-status').textContent = direction
            ? `Parada movida a la posición ${draft.stops.findIndex((row) => row.id === stop.id) + 1}. Revisa los valores de los tramos afectados.`
            : 'Parada eliminada. Revisa los valores de los tramos afectados.';
        });
        actions.append(button);
      }
      item.append(actions);
    });
  }
  for (const name of [
    'origin',
    'destination',
    'departure_time',
    'ant_resolution_number',
    'status',
  ]) {
    find(name).addEventListener(name === 'status' ? 'change' : 'input', () => {
      draft = editField(draft, name, find(name).value);
      clearErrors();
      if (name === 'origin' || name === 'destination') renderPrices();
    });
  }
  const hasStops = find('has-stops');
  const stopSection = find('stop-fields');
  hasStops.checked = false;
  hasStops.addEventListener('change', () => {
    draft = hasStops.checked ? addStop(draft) : clearStops(draft);
    stopSection.hidden = !hasStops.checked;
    find('stop-status').textContent = '';
    clearErrors();
    renderStops();
    renderPrices();
  });
  find('add-stop').addEventListener('click', () => {
    if (!hasStops.checked) return;
    draft = addStop(draft);
    clearErrors();
    renderStops();
    renderPrices();
    control(draft.stops.at(-1).id).focus();
    find('stop-status').textContent =
      'Parada añadida. Introduce su nombre y revisa los tramos afectados.';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (connected && find('frequency-fields').disabled) return;
    clearErrors();
    const { errors, data } = reviewDraft(draft);
    if (connected) {
      const validTime = (value) =>
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '');
      if (!validTime(find('arrival_time').value))
        errors.arrival_time = 'Introduce la hora de llegada al destino.';
      for (const stop of draft.stops)
        for (const kind of ['arrival', 'departure']) {
          if (!validTime(stop[`${kind}_time`]))
            errors[`${kind}-${stop.id}`] =
              'Completa el horario de esta parada.';
        }
    }
    if (connected && !group.value)
      errors.bus_group_id = 'Selecciona el grupo de buses de la frecuencia.';
    for (const [id, message] of Object.entries(errors)) {
      control(id).setAttribute('aria-invalid', 'true');
      const error = find(`${id}-error`);
      error.textContent = message;
      error.hidden = false;
    }
    const first = Object.keys(errors)[0];
    if (!first && connected) {
      onValid({
        ...data,
        bus_group_id: group.value,
        arrival_time: find('arrival_time').value,
        stop_times: draft.stops.map((stop) => ({
          arrival_time: stop.arrival_time,
          departure_time: stop.departure_time,
        })),
        ...(places && draft.stops.length && {
          stop_canton_codes: draft.stops.map((stop) => stop.cantonCode),
        }),
        ...Object.fromEntries(locationFields.map(({ id, code }) => [`${id}_canton_code`, code()])),
      });
      return;
    }
    find('review-status').textContent = first
      ? `Revisa los campos indicados (${Object.keys(errors).length}). No se ha guardado ninguna frecuencia desde esta pantalla.`
      : 'Datos revisados. Esta pantalla todavía no guarda frecuencias; la conexión se incorporará después.';
    (first ? control(first) : find('review-status')).focus();
  });
  renderStops();
  renderPrices();
  find('frequency-fields').disabled = connected;
  return {
    ...(places && {
      setPlaces(catalog) {
        placeCatalog = catalog;
        for (const fields of locationFields) fields.setPlaces(catalog);
        renderStops();
      },
    }),
    setGroups(groups) {
      const selected = group.value;
      group.replaceChildren(new Option('Selecciona un grupo', ''));
      for (const { id, name } of groups) group.add(new Option(name, id));
      if (groups.some(({ id }) => id === selected)) group.value = selected;
    },
    reset() {
      draft = createDraft();
      form.reset();
      stopSection.hidden = true;
      for (const fields of locationFields) fields.reset();
      clearErrors();
      renderStops();
      renderPrices();
      find('stop-status').textContent = '';
    },
    render({ mode, message, frequency, errorField }) {
      const ready = mode === 'ready';
      find('frequency-fields').disabled = !ready;
      form.querySelector('button[type=submit]').textContent =
        mode === 'saving' ? 'Guardando…' : 'Crear frecuencia';
      form.setAttribute(
        'aria-busy',
        String(mode === 'checking' || mode === 'saving'),
      );
      find('review-status').textContent = message;
      find('check-session').textContent =
        mode === 'groups-error' ? 'Volver a cargar los datos' : 'Comprobar sesión';
      find('check-session').hidden = ![
        'signed-out',
        'check-error',
        'groups-error',
        'uncertain',
      ].includes(mode);
      find('new-frequency').hidden = mode !== 'success';
      find('frequency-result').hidden = mode !== 'success';
      find('frequency-summary').replaceChildren();
      if (frequency) {
        for (const [label, value] of [
          ['Identificador', frequency.id],
          [
            'Recorrido',
            [frequency.origin, ...frequency.stops, frequency.destination].join(
              ' → ',
            ),
          ],
          ['Hora de salida', frequency.departure_time],
          [
            'Hora de llegada',
            frequency.schedule?.arrivalTime || 'Pendiente de configurar',
          ],
          ['Resolución ANT', frequency.ant_resolution_number],
          ['Estado', frequency.status === 'ACTIVE' ? 'Activa' : 'Inactiva'],
        ]) {
          find('frequency-summary').append(
            element('dt', label),
            element('dd', value),
          );
        }
      }
      if (errorField) {
        control(errorField).setAttribute('aria-invalid', 'true');
        const error = find(`${errorField}-error`);
        error.textContent = message;
        error.hidden = false;
        control(errorField).focus();
      } else find('review-status').focus();
    },
  };
}

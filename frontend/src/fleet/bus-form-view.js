import { renderLayoutGrid } from './layout-grid.js';
// FLEET-05: presenta el formulario. Los datos llegan por parámetro; bus-controller.js los pide a la API.
import {
  buildBusData,
  formatPhotoSize,
  seatsByDeck,
  validateBusFields,
  validatePhotos,
} from './bus-form.js';

import { mountSeatEditor } from './bus-seat-editor.js';

const FIELD_NAMES = [
  'chassisOptionId',
  'plate',
  'vin',
  'unitNumber',
  'bodyworkBrand',
  'color',
  'busGroupId',
  'seatLayoutId',
];
const PHOTOS_FIELD = 'photos';
const DISABLED_SEATS = { name: 'disabledSeatKeys', deckClass: 'seat-deck' };
const VIP_SEATS = { name: 'vipSeatKeys', deckClass: 'vip-deck' };
const ACCESSIBLE_SPACES = {
  name: 'accessibleSeatKeys',
  deckClass: 'accessible-deck',
};

function addOptions(select, items, describe) {
  for (const item of items) select.add(new Option(describe(item), item.id));
}

function showStatus(status, text, tone) {
  status.textContent = text;
  status.hidden = false;
  status.dataset.tone = tone;
}

function setFieldError(form, name, message) {
  const control = form.elements[name];
  const error = form.querySelector(`#${name}-error`);
  error.textContent = message ?? '';
  error.hidden = !message;
  if (message) control.setAttribute('aria-invalid', 'true');
  else control.removeAttribute('aria-invalid');
}

function renderSeats(container, layout, { name, deckClass }) {
  container.replaceChildren();
  for (const deck of layout ? seatsByDeck(layout) : []) {
    const group = document.createElement('fieldset');
    group.className = deckClass;
    const legend = document.createElement('legend');
    legend.textContent = `Piso ${deck.number}`;
    const seats = document.createElement('div');
    seats.className = 'seat-options';
    for (const seat of deck.seats) {
      const label = document.createElement('label');
      label.className = 'seat-option';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = name;
      input.value = seat.key;
      label.append(input, ` ${seat.label}`);
      seats.append(label);
    }
    group.append(legend, seats);
    container.append(group);
  }
}

function renderPhotos(list, files) {
  list.replaceChildren(
    ...files.map((file) => {
      const item = document.createElement('li');
      item.textContent = `${file.name} · ${formatPhotoSize(file.size)}`;
      return item;
    }),
  );
}

function readValues(form) {
  return Object.fromEntries(FIELD_NAMES.map((name) => [name, form.elements[name].value]));
}

function selectedSeats(form, name) {
  return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

export function mountBusForm(form, { busGroups, seatLayouts, seatTypes = [], onValid }) {
  const fields = form.querySelector('#bus-fields');
  const status = form.querySelector('#bus-form-status');
  const seatSection = form.querySelector('#seat-section');
  const seatDecks = form.querySelector('#seat-decks');
  const vipDecks = form.querySelector('#vip-decks');
  const accessibleDecks = form.querySelector('#accessible-decks');
  const seatNotice = form.querySelector('#seat-notice');
  const typeAssignments = form.querySelector('#type-assignments');
  let editor;
  const legacyControls = form.querySelector('#legacy-seat-controls');
  if (legacyControls && seatTypes.length) legacyControls.hidden = true;
  const photoList = form.querySelector('#photo-list');
  const preview = document.createElement('div');
  preview.id = 'bus-layout-preview';
  seatSection.prepend(preview);
  const findLayout = (id) => seatLayouts.find((layout) => layout.id === id);

  if (busGroups.length === 0) {
    showStatus(
      status,
      'Tu cooperativa aún no tiene grupos de buses. Necesitas uno para registrar un bus. ',
      'error',
    );
    const createGroup = document.createElement('a');
    createGroup.href = '/pages/grupos-buses.html';
    createGroup.textContent = 'Crear un grupo de buses';
    status.append(createGroup);
    return;
  }
  addOptions(form.elements.busGroupId, busGroups, (group) => group.name);
  addOptions(
    form.elements.seatLayoutId,
    seatLayouts,
    (layout) => `${layout.name} · ${layout.capacity} asientos`,
  );
  fields.disabled = false;
  status.hidden = true;

  form.elements.seatLayoutId.addEventListener('change', (event) => {
    const changedType = editor?.hasChanges();
    const hadSelection =
      changedType ||
      selectedSeats(form, DISABLED_SEATS.name).length +
        selectedSeats(form, VIP_SEATS.name).length +
        selectedSeats(form, ACCESSIBLE_SPACES.name).length >
        0;
    const layout = findLayout(event.target.value);
    if (
      layout?.decks.every((deck) => Number.isInteger(deck.rows) && Number.isInteger(deck.columns))
    )
      renderLayoutGrid(preview, layout);
    else preview.replaceChildren();
    renderSeats(seatDecks, layout, DISABLED_SEATS);
    renderSeats(vipDecks, layout, VIP_SEATS);
    renderSeats(accessibleDecks, layout, ACCESSIBLE_SPACES);
    if (seatTypes.length && typeAssignments) {
      typeAssignments.replaceChildren();
      editor = layout ? mountSeatEditor(typeAssignments, { layout, seatTypes }) : undefined;
    }
    seatSection.hidden = !layout;
    seatNotice.hidden = !hadSelection;
  });

  form.elements[PHOTOS_FIELD].addEventListener('change', (event) => {
    const files = [...event.target.files];
    renderPhotos(photoList, files);
    setFieldError(form, PHOTOS_FIELD, files.length ? validatePhotos(files) : null);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = readValues(form);
    const files = [...form.elements[PHOTOS_FIELD].files];
    const errors = { ...validateBusFields(values) };
    const photoError = validatePhotos(files);
    if (photoError) errors[PHOTOS_FIELD] = photoError;
    for (const name of [...FIELD_NAMES, PHOTOS_FIELD]) setFieldError(form, name, errors[name]);

    if (Object.keys(errors).length > 0) {
      showStatus(status, 'Revisa los campos señalados.', 'error');
      status.focus();
      return;
    }
    status.hidden = true;
    const layout = findLayout(values.seatLayoutId);
    let batch;
    try {
      batch = editor?.data();
    } catch (error) {
      showStatus(status, error.message, 'error');
      status.focus();
      return;
    }
    const accessible = batch?.accessibleSeatKeys || selectedSeats(form, ACCESSIBLE_SPACES.name);
    if (selectedSeats(form, VIP_SEATS.name).some((key) => accessible.includes(key))) {
      showStatus(status, 'Una posición accesible no puede ser VIP. Revisa las marcas.', 'error');
      status.focus();
      return;
    }
    const data = buildBusData(
      values,
      layout,
      batch?.disabledSeatKeys || selectedSeats(form, DISABLED_SEATS.name),
      selectedSeats(form, VIP_SEATS.name),
      accessible,
    );
    if (batch) {
      delete data.vipSeatKeys;
      data.seatTypeAssignments = batch.seatTypeAssignments;
    }
    onValid(data, files);
  });
  return {
    replaceSeatTypes(nextTypes) {
      editor?.replaceSeatTypes(nextTypes);
      seatTypes = nextTypes;
    },
  };
}

export function showFormStatus(form, text, tone) {
  const status = form.querySelector('#bus-form-status');
  showStatus(status, text, tone);
  status.focus();
}

// Adaptador para bus-controller.js; un estado final bloquea el formulario para no reenviar.
export function createBusFormView(form) {
  const fields = form.querySelector('#bus-fields');
  const submitButton = fields.querySelector('button[type="submit"]');
  const submitLabel = submitButton.textContent;
  const loginLink = form.querySelector('#login-link');
  const newBus = form.querySelector('#new-bus');
  let locked = false;
  let mounted;

  function lock(text, tone) {
    locked = true;
    fields.disabled = true;
    showFormStatus(form, text, tone);
  }

  return {
    mount: (options) => {
      mounted = mountBusForm(form, options);
    },
    replaceSeatTypes: (types) => mounted?.replaceSeatTypes(types),
    status: (text, tone) => showFormStatus(form, text, tone),
    // VALID-01: marca un campo indicado por el servidor; false si no es un campo del formulario.
    fieldError(name, message) {
      if (!FIELD_NAMES.includes(name)) return false;
      setFieldError(form, name, message);
      form.elements[name].focus();
      return true;
    },
    busy(active) {
      submitButton.textContent = active ? 'Registrando…' : submitLabel;
      fields.disabled = active || locked;
    },
    replaceGroups(busGroups) {
      const select = form.elements.busGroupId;
      [...select.options].slice(1).forEach((option) => option.remove());
      addOptions(select, busGroups, (group) => group.name);
    },
    registered(bus) {
      lock(
        `Bus ${bus.plate} registrado: unidad ${bus.unitNumber}, ${bus.capacity} asientos ofrecidos.`,
        'success',
      );
      newBus.hidden = false;
    },
    signedOut(text) {
      lock(text, 'error');
      loginLink.hidden = false;
    },
    blocked: (text) => lock(text, 'error'),
  };
}

import { createApiClient } from '../api/api-client.js';
import {
  PLACES_PATH,
  ROUTE_MESSAGES,
  placesFromCatalog,
  resolvePlace,
  validateRoute,
} from './place-catalog.js';
import { mountPlaceCombobox } from './place-combobox.js';

// CRF-000061: origen y destino del buscador público se eligen del catálogo de cantones.
const pairs = [
  ['#origin', '#destination'],
  ['#home-origin', '#home-destination'],
]
  .map(([origin, destination]) => [
    document.querySelector(origin),
    document.querySelector(destination),
  ])
  .filter(([origin, destination]) => origin && destination);

let places = null;
const getPlaces = () => places;

function notice(form, message) {
  let note = form.querySelector('.place-notice');
  if (!note) {
    note = document.createElement('p');
    note.className = 'place-notice';
    note.setAttribute('role', 'status');
    form.prepend(note);
  }
  note.textContent = message;
}

function swapButton(origin, destination) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-outline-dark btn-sm place-swap';
  button.textContent = 'Intercambiar origen y destino';
  button.addEventListener('click', () => {
    [origin.input.value, destination.input.value] = [destination.input.value, origin.input.value];
    origin.clearError();
    destination.clearError();
    origin.input.focus();
  });
  destination.input.closest('.place-field').after(button);
}

for (const [originInput, destinationInput] of pairs) {
  const form = originInput.form;
  const origin = mountPlaceCombobox(originInput, { getPlaces });
  const destination = mountPlaceCombobox(destinationInput, { getPlaces });
  swapButton(origin, destination);
  // Captura en el documento: se valida antes que cualquier otro manejador del envío.
  document.addEventListener(
    'submit',
    (event) => {
      if (event.target !== form) return;
      for (const field of [origin, destination]) field.clearError();
      const problem = validateRoute(
        { origin: origin.input.value, destination: destination.input.value },
        places,
      );
      if (problem) {
        event.preventDefault();
        event.stopPropagation();
        const field = problem.field === 'origin' ? origin : destination;
        field.showError(ROUTE_MESSAGES[problem.code]);
        field.input.focus();
        return;
      }
      if (places)
        for (const field of [origin, destination])
          field.input.value = resolvePlace(places, field.input.value).value;
    },
    true,
  );
}

if (pairs.length)
  createApiClient()
    .request(PLACES_PATH)
    .then((catalog) => {
      places = placesFromCatalog(catalog);
    })
    .catch(() => {
      for (const [origin] of pairs)
        notice(
          origin.form,
          'No pudimos cargar la lista de lugares. Escribe el origen y el destino.',
        );
    });

import { filterPlaces } from './place-catalog.js';

// CRF-000061: combobox con lista (ARIA 1.2) para elegir un lugar del catálogo.
export function mountPlaceCombobox(input, { getPlaces }) {
  const document = input.ownerDocument;
  const listId = `${input.id}-options`;
  const errorId = `${input.id}-error`;
  const label = document.querySelector(`label[for="${input.id}"]`)?.textContent.trim() ?? '';

  const wrapper = document.createElement('div');
  wrapper.className = 'place-field';
  // El margen pasa al contenedor para que la lista quede pegada al campo.
  if (input.classList.contains('mb-3')) {
    input.classList.remove('mb-3');
    wrapper.classList.add('mb-3');
  }
  input.before(wrapper);
  wrapper.append(input);
  const list = document.createElement('ul');
  list.id = listId;
  list.className = 'place-options';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  list.hidden = true;
  const error = document.createElement('p');
  error.id = errorId;
  error.className = 'place-error';
  error.hidden = true;
  wrapper.append(list, error);

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', listId);
  input.setAttribute('autocomplete', 'off');
  const describedBy = input.getAttribute('aria-describedby');
  input.setAttribute('aria-describedby', describedBy ? `${describedBy} ${errorId}` : errorId);

  let matches = [];
  let active = -1;

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function highlight(index) {
    const options = list.querySelectorAll('[role="option"]');
    options.forEach((option, position) =>
      option.setAttribute('aria-selected', String(position === index)),
    );
    active = index;
    if (index < 0) return input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-activedescendant', options[index].id);
    options[index].scrollIntoView?.({ block: 'nearest' });
  }
  function render() {
    const places = getPlaces();
    if (!places) return close();
    matches = filterPlaces(places, input.value);
    list.replaceChildren(
      ...matches.map((place, index) => {
        const option = document.createElement('li');
        option.id = `${listId}-${index}`;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = place.value;
        const province = document.createElement('span');
        province.className = 'place-province';
        province.textContent = place.province;
        option.append(province);
        // mousedown mantiene el foco en el campo para que el clic elija la opción.
        option.addEventListener('mousedown', (event) => event.preventDefault());
        option.addEventListener('click', () => choose(index));
        return option;
      }),
    );
    if (!matches.length) {
      const empty = document.createElement('li');
      empty.className = 'place-empty';
      empty.textContent = 'Sin coincidencias en el catálogo.';
      list.append(empty);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight(-1);
  }
  function choose(index) {
    const place = matches[index];
    if (!place) return;
    input.value = place.value;
    clearError();
    close();
    input.dispatchEvent(new document.defaultView.Event('change', { bubbles: true }));
  }
  function showError(message) {
    error.textContent = message;
    error.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  }
  function clearError() {
    error.textContent = '';
    error.hidden = true;
    input.removeAttribute('aria-invalid');
  }

  input.addEventListener('input', () => {
    clearError();
    render();
  });
  input.addEventListener('focus', render);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (event) => {
    const open = !list.hidden;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) render();
      if (!matches.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      highlight((active + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && open && active >= 0) {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  });

  return { input, close, showError, clearError };
}

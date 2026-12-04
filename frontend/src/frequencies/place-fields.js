const normalize = (value) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();

export function mountPlaceFields(input) {
  const { id, ownerDocument: document } = input;
  const title = input.labels[0].textContent;
  input.labels[0].hidden = true;
  input.type = 'hidden';

  function picker(label, name) {
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'form-control';
    search.placeholder = `Buscar ${label.toLowerCase()}`;
    search.setAttribute('aria-label', `${title} · ${search.placeholder}`);
    const select = document.createElement('select');
    select.id = `${id}-${name}`;
    select.className = 'form-select';
    select.required = true;
    const caption = document.createElement('label');
    caption.className = 'form-label';
    caption.htmlFor = select.id;
    caption.textContent = `${title} · ${label}`;
    input.before(caption, search, select);
    return { search, select };
  }

  const province = picker('Provincia', 'province');
  const canton = picker('Cantón', 'canton');
  canton.select.setAttribute('aria-describedby', input.getAttribute('aria-describedby') || '');
  let provinces = [];
  let cantons = [];

  function render({ search, select }, rows, placeholder) {
    const previous = select.value;
    select.replaceChildren(new document.defaultView.Option(placeholder, ''));
    for (const { code, name, route_name } of rows) {
      if (code === previous || normalize(name).includes(normalize(search.value))) {
        const option = new document.defaultView.Option(name, code);
        option.dataset.routeName = route_name ?? name;
        select.add(option);
      }
    }
    select.value = previous;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }

  function updateValue() {
    input.value = canton.select.value ? canton.select.selectedOptions[0].dataset.routeName : '';
    input.dispatchEvent(new document.defaultView.Event('input'));
  }

  function renderCantons(notify = true) {
    const code = province.select.value;
    canton.search.disabled = canton.select.disabled = !code;
    render(canton, cantons.filter(({ province_code }) => province_code === code), 'Selecciona un cantón');
    if (notify !== false) updateValue();
  }

  province.search.addEventListener('input', () => render(province, provinces, 'Selecciona una provincia'));
  province.select.addEventListener('change', () => {
    canton.search.value = canton.select.value = '';
    renderCantons();
  });
  canton.search.addEventListener('input', renderCantons);
  canton.select.addEventListener('change', updateValue);

  return {
    id,
    control: canton.select,
    provinceControl: province.select,
    code: () => canton.select.value,
    setPlaces(catalog, selectedCode) {
      ({ provinces, cantons } = catalog);
      render(province, provinces, 'Selecciona una provincia');
      if (selectedCode !== undefined) {
        province.select.value = cantons.find(({ code }) => code === selectedCode)?.province_code ?? '';
        renderCantons(false);
        canton.select.value = selectedCode;
      } else renderCantons();
    },
    reset() {
      province.search.value = province.select.value = canton.search.value = canton.select.value = '';
      render(province, provinces, 'Selecciona una provincia');
      renderCantons();
    },
  };
}

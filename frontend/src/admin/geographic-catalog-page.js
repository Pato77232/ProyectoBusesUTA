import { createApiClient } from '../api/api-client.js';

const status = document.querySelector('#catalog-status');
const container = document.querySelector('#provinces');

try {
  const { provinces, cantons } = await createApiClient().request('/api/v1/places');
  const sections = document.createDocumentFragment();
  for (const province of provinces) {
    const section = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = province.name;
    const list = document.createElement('ul');
    for (const canton of cantons.filter(({ province_code }) => province_code === province.code)) {
      const item = document.createElement('li');
      item.textContent = canton.name;
      list.append(item);
    }
    section.append(heading, list);
    sections.append(section);
  }
  container.append(sections);
  status.textContent = `${provinces.length} provincias · ${cantons.length} cantones`;
} catch {
  status.textContent = 'No se pudo cargar el catálogo. Recarga la página para intentarlo de nuevo.';
}

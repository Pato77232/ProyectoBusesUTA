// FLEET-05 T3: punto de entrada de registrar-bus.html.
import { replaceCatalogOptions, loadBusCatalogs } from './bus-catalog-options.js';
import { createApiClient } from '../api/api-client.js';
import { createBusController } from './bus-controller.js';
import { createBusFormView } from './bus-form-view.js';

const form = document.querySelector('#bus-form');
const client = createApiClient();
const view = createBusFormView(form);
function renderCatalogs({ brands, chassis }) {
  replaceCatalogOptions(form.elements.bodyworkBrand, brands, {
    useName: true,
    placeholder: 'Elige una marca',
  });
  replaceCatalogOptions(form.elements.chassisOptionId, chassis, {
    placeholder: 'Elige una opción de chasis',
  });
  return brands.length > 0 && chassis.length > 0;
}
async function start() {
  try {
    const available = renderCatalogs(await loadBusCatalogs(client));
    if (!available) {
      view.blocked(
        'No hay marcas u opciones de chasis activas. Solicítalas a Administración General y recarga la página.',
      );
      return;
    }
    const { seatTypes } = await client.request('/api/v1/seat-types?status=ACTIVE');
    if (!seatTypes.some((type) => type.systemCode === 'NORMAL')) throw new Error();
    const mount = view.mount;
    view.mount = (options) => mount({ ...options, seatTypes });
    await createBusController({ client, view }).start();
  } catch {
    view.blocked('No pudimos cargar los catálogos. Comprueba tu sesión y recarga la página.');
  }
}
start();

const reload = document.querySelector('#reload-seat-types');
reload.addEventListener('click', async () => {
  reload.disabled = true;
  try {
    const { seatTypes } = await client.request('/api/v1/seat-types?status=ACTIVE');
    if (!seatTypes.some((type) => type.systemCode === 'NORMAL')) throw new Error();
    view.replaceSeatTypes(seatTypes);
    view.status(
      'Catálogo actualizado. Revisa los tipos inactivos; tus campos y fotografías se conservaron.',
      'info',
    );
  } catch {
    view.status('No pudimos actualizar los tipos. Tus datos se conservaron.', 'error');
  } finally {
    reload.disabled = false;
  }
});

const refreshCatalogs = document.querySelector('#reload-bus-catalogs');
refreshCatalogs.addEventListener('click', async () => {
  refreshCatalogs.disabled = true;
  try {
    renderCatalogs(await loadBusCatalogs(client));
    view.status(
      'Marcas y chasis actualizados. Revisa tu selección; los demás campos y fotografías se conservaron.',
      'info',
    );
  } catch {
    view.status('No pudimos actualizar los catálogos. Tus datos se conservaron.', 'error');
  } finally {
    refreshCatalogs.disabled = false;
  }
});

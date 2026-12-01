// FLEET-05 T3: punto de entrada de registrar-bus.html.
import { createApiClient } from '../api/api-client.js';
import { createBusController } from './bus-controller.js';
import { createBusFormView } from './bus-form-view.js';

const form = document.querySelector('#bus-form');
const client = createApiClient();
const view = createBusFormView(form);
async function start() {
  try {
    const { seatTypes } = await client.request('/api/v1/seat-types?status=ACTIVE');
    if (!seatTypes.some((type) => type.systemCode === 'NORMAL')) throw new Error();
    const mount = view.mount;
    view.mount = (options) => mount({ ...options, seatTypes });
    await createBusController({ client, view }).start();
  } catch {
    view.blocked(
      'No pudimos cargar los tipos de asiento. Comprueba tu sesión y recarga la página.',
    );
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

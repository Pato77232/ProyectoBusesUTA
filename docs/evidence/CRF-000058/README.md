# CRF-000058 · evidencia local

Fecha de verificación: 1 de diciembre de 2026. Issue #132, CRF aprobado y
asignado a Shirley. Esta evidencia no sustituye el registro oficial de pruebas
ni la revisión humana en el Sistema de Control de Cambios.

## Rama y alcance

- Rama local: `feature/CRF-000058-buscador-inicio`.
- Base verificada: `develop` en `33faacf0e44f073f25d24de4c835acbafb34de22`.
- Se agregó al inicio un formulario para origen, destino, fecha y entre 1 y 10
  pasajeros. La fecha mínima y el valor inicial corresponden al día local de
  Ecuador.
- `GET /api/v1/trips` valida `passengers` y filtra viajes según el número de
  asientos libres para el tramo, consultando el conteo de solo lectura que se
  expone a Search desde la superficie pública de composición de Reservas. Ese
  enlace es interno del servidor, no un endpoint HTTP anónimo. Sin `passengers`
  se conserva el comportamiento de búsqueda previo.
- La página de resultados recupera los cuatro filtros de la URL y busca al
  entrar desde el inicio. Si no hay capacidad suficiente, muestra un mensaje
  explícito. La búsqueda no reserva asientos; Reservas vuelve a comprobar la
  disponibilidad al seleccionar y reservar.
- No se añadieron migraciones ni dependencias, ni se cambiaron reglas de
  confirmación o compra.

## Comprobaciones aprobadas

- Frontend `npm test`: **581/581**.
- Frontend `npm run lint`: aprobado.
- Chrome smoke con API HTTP controlada: aprobado en **1280 px y 360 px**. Comprobó
  fecha local/min, límite de 10 pasajeros, envío de 5 pasajeros desde el inicio,
  restauración de parámetros, enlace por tramo, DOM sin interpretar contenido
  externo y limpieza de resultados al fallar la API. No equivale a una prueba en
  el despliegue de QA.
- Backend unitarias dirigidas (`search-request`, `search-trips` y conteo de
  disponibilidad): **24/24**.
- Backend integración `tests/integration/route-sheets/trip-queries.test.js`
  con PostgreSQL efímero: **8/8**, incluida búsqueda HTTP con `passengers=5`.
  Se actualizaron los datos de ese fixture para proporcionar el
  `bus_group_id` ahora obligatorio; no se cambiaron sus expectativas.
- Backend `npm run lint` y `npm run format:check`: aprobados.
- `git diff --check`: aprobado.

## Límites y resultados fallidos

- Backend `npm run test:unit`: **2432 aprobadas y 3 fallidas** en 2 de 141
  suites. `server.test.js` espera la composición antigua sin `busGroupQueries`;
  `migration-catalog.test.js` espera 42 migraciones y omite
  `1794420000000-link-frequencies-to-bus-groups`, que ya está en la base de la
  rama. No se modificaron esas aserciones.
- Backend `npm run test:integration` se inició con PostgreSQL efímero y se
  detuvo después de comprobar fallos de regresión fuera del alcance: varios
  fixtures todavía insertan `frequencies` sin el `bus_group_id` obligatorio;
  algunos dobles de Route Sheets no implementan
  `findActiveByBusGroupId`; `migration-catalog` conserva comparaciones que no
  incluyen la nueva columna y se observaron timeouts en migraciones. No se
  obtuvo un total final de esta ejecución interrumpida y no se atribuyen esos
  fallos al buscador.
- La prueba `tests/integration/bookings/real-availability.test.js` tampoco pudo
  iniciar sus escenarios: su fixture omite `bus_group_id`. La integración
  dirigida de búsqueda sí ejercitó la disponibilidad real por la ruta del
  buscador.
- No se certificó una compra real en un despliegue de QA ni una revisión humana.
  No se creó PR, no se fusionó ni se publicó tag.

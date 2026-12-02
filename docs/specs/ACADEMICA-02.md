# ACADEMICA-02: Simulacro de hotfix del buscador de viajes (DI-SEARCH-01)

- **ID local:** ACADEMICA-02. Defecto inducido **DI-SEARCH-01**.
- **Solicitud de cambio:** CRF-000068 (A-06), issue [#160](https://github.com/Pato77232/ProyectoBusesUTA/issues/160). Tipo ITIL: Emergencia (simulacro).
- **Solicitante y responsable del defecto:** Edwin. **Responsable del hotfix:** Shirley. **Prueba y revisa:** Leslie, según el cruce de la guía de implementación.
- **Condiciones del CCC (David):** ejecutarlo como simulacro en el entorno de pruebas, sin tocar producción, y publicar el hotfix con el tag `v0.2.2`.
- **Estado del defecto:** **introducido** el 30/11/2026 en el commit `77d5dd4` (`77d5dd4b3436b9f1c2626c847778bc124d0b7f1d`), solo en esta rama aislada de pruebas. Autorizado por David (CCC), que eligió la opción A (simulacro con revert desde la rama del simulacro); Edwin comunicó la aprobación el 30/11/2026 y queda pendiente su registro textual en el expediente de CRF-000068. Ver [errores-inducidos.md](../errores-inducidos.md).
- **Rama del simulacro:** `feature/CRF-000068-simulacro-busqueda`, creada desde `main` (`12b5f05`). El defecto nunca entra en `main`.

## 1. Propósito académico

Ejercitar el procedimiento de cambio de emergencia de punta a punta: detectar una caída del buscador, abrir una rama `hotfix/`, revertir el commit que la causó, verificar, publicar el tag y documentar cada paso en el Sistema de Control de Cambios.

## 2. Regla afectada

- **Comportamiento correcto (SEARCH-01 y SEARCH-02):** la búsqueda pública y las próximas salidas muestran los viajes de hojas de ruta publicadas.
- **Desviación deliberada:** el filtro de hojas publicadas usa un valor de estado inexistente. La consulta falla y la API responde 503.

## 3. Defecto exacto

Un solo commit cambia las dos consultas de `backend/src/modules/route-sheets/infrastructure/create-public-trip-search.js`:

```diff
-      WHERE s.status='PUBLISHED' AND a.position<b.position
+      WHERE s.status='PUBLISH' AND a.position<b.position
...
-      WHERE s.status='PUBLISHED' AND t.departure_at>clock_timestamp()
+      WHERE s.status='PUBLISH' AND t.departure_at>clock_timestamp()
```

`route_sheets.status` es del tipo enumerado `route_sheet_status`; `'PUBLISH'` no es un valor válido, así que PostgreSQL rechaza la consulta.

Mensaje del commit de introducción, para que el hotfix lo identifique:

```text
fix(search): simplifica el filtro de hojas publicadas

DI-SEARCH-01 · simulacro CRF-000068. Defecto inducido autorizado en ACADEMICA-02.
```

## 4. Alcance e impacto

- **Afectado:** `GET /api/v1/trips/search` y `GET /api/v1/trips/upcoming` responden 503. En «Buscar viajes» aparece «No se pudo comprobar la oferta. Revisa los datos y vuelve a buscar.» y en próximas salidas «No se pudieron consultar las próximas salidas. Pulsa «Actualizar».». Sin búsqueda no se puede iniciar una compra en línea.
- **Sigue funcionando:** inicio de sesión, flota, frecuencias, hojas de ruta, boletería por enlace directo a una reserva existente, comprobantes y boletos ya emitidos.
- **Datos:** el defecto no escribe ni borra nada; revertirlo restablece el servicio sin migraciones.

## 5. Pasos y datos para reproducirlo

1. Entorno de pruebas (QA local con Docker) desde la rama del simulacro **sin** el commit del defecto.
2. Datos: una cooperativa con un grupo, un bus activo, una frecuencia Ambato → Quito y una hoja de ruta **publicada** con salida en una fecha futura.
3. Buscar viajes Ambato → Quito en esa fecha: aparece el viaje. Guardar la captura «antes».
4. Aplicar el commit DI-SEARCH-01 y reconstruir: `docker compose up -d --build backend`.
5. Repetir la búsqueda: aparece el mensaje de error y no hay viajes; la portada no muestra próximas salidas. Guardar la captura «después» y la respuesta 503 de la API.

## 6. Prueba que lo evidencia

`backend/tests/integration/route-sheets/trip-queries.test.js` con PostgreSQL aislado:

| Versión | Resultado |
|---|---|
| Sin el defecto (`12b5f05`) | 8 de 8 superadas |
| Con DI-SEARCH-01 | **2 fallidas**, 6 superadas: «búsqueda nocturna usa la fecha local de cada embarque y su tarifa explícita» y «SEARCH-02: próximas salidas listan el recorrido completo por fecha y cooperativa» (esperado 200, recibido 503) |

Comprobado el 29 de noviembre de 2026 aplicando el cambio sin commitearlo y revirtiéndolo después. Las pruebas no se modifican: deben fallar con el defecto y volver a pasar con el hotfix.

## 7. Hotfix implementado y verificado en QA (Shirley)

1. Rama `hotfix/CRF-000068-corregir-filtro-publicados`, basada en `feature/CRF-000068-simulacro-busqueda` en `46c5370`, que contiene el defecto. `main` no se modificó.
2. Revert del commit `77d5dd4b3436b9f1c2626c847778bc124d0b7f1d`, registrado en `5b579505c67931c40fee9d928b0c3d921c015e18`. Restaura `s.status='PUBLISHED'` en las consultas de búsqueda y próximas salidas.
3. En QA local con PostgreSQL efímero: `trip-queries.test.js` pasa 8/8; `commercial-purchase.test.js`, 10/10; `real-sale-confirmation.http.test.js`, 4/4 y verifica por HTTP la venta del boleto/asiento al aprobar el comprobante.
4. `npm run lint`, `npm run format:check` y las pruebas unitarias pasan (2.237). La suite completa `npm test` termina con error: `migration-catalog.test.js` falló al ejecutar el proceso de reversión y `fleet/bus-photo-storage.test.js` excedió su límite de 20 segundos. No se modificaron esas pruebas.
5. No se hizo merge ni tag. La publicación de `v0.2.2` queda pendiente de confirmación del CCC porque `main` permanece sin cambios.

Los resultados de esta sección son logs automatizados; no se tomaron capturas de la interfaz web. Los completa §7.1.

### 7.1 Verificación solicitada por el CCC (01/12/2026)

David pidió investigar los fallos de §7.4, comprobar una compra completa y adjuntar evidencia antes/después del entorno de pruebas. Edwin lo verificó con Codex sobre `83cfca1` (`83cfca1c4a56c65348ed7a673f62befaa8f74f7a`). Evidencia en [docs/evidence/CRF-000068](../evidence/CRF-000068/).

1. **El hotfix no cambia código.** `git diff 12b5f05 83cfca1 -- backend frontend` está vacío: la rama solo agrega documentación, versión y CHANGELOG. Cualquier fallo de pruebas en `83cfca1` se reproduce igual en `main`.
2. **Suite completa en verde** con PostgreSQL efímero recién creado (`docker-compose.test.yml`): `npm run lint` y `npm run format:check` sin errores; `npm test` con 2.237 unitarias y 750/750 de integración. Archivo: `suite-completa-83cfca1.txt`.
3. **Fallo previo dependiente del orden de las suites.** En una primera corrida sobre una base ya usada falló `fleet/bus-seat-immutability.test.js` («la migración se revierte y reaplica sin alterar asientos»; 749/750). Causa: `bookings/booking-sale-confirmation.test.js` deja una reserva `REJECTED` en la base compartida y la migración `1794090000000-booking-sale-lifecycle` se niega a revertir, que es lo que está diseñada para hacer, mientras existan ventas o rechazos. Reproducido en cuatro pasos sobre `12b5f05` (v0.2.1). Archivo: `reproduccion-fallo-previo-main.txt`.
4. **`migration-catalog` y `bus-photo-storage`:** pasaron 19/19 y 18/18 en tres rondas sobre `12b5f05`. Usan entre el 50 % y el 70 % del límite de 20 s por prueba. La más lenta de fotos tarda 13,8 s porque Jest compara dos buffers de 5 MB byte a byte, trabajo de CPU: escribir y leer en disco tarda 5 ms. Las de reversión de migraciones tardan entre 9,9 y 12,8 s porque lanzan un proceso de Node por paso. En un equipo más lento o con carga superan los 20 s, lo que explica los fallos de §7.4. Archivo: `migration-catalog-y-bus-photo-storage.txt`.
5. **No se modificó ninguna prueba**, no se desactivaron y no se amplió el límite de tiempo. Corregir la fragilidad de los puntos 3 y 4 cambia pruebas previas, fuera del alcance de este hotfix; requiere spec propia y aprobación.
6. **Evidencia antes/después** con la pila completa de `docker-compose.yml`, como en el README, con credenciales efímeras y el frontend publicado en un puerto alternativo. Navegador Edge, capturas a 1280 y 375 px. Script: `qa-navegador.cjs`; se copia a `frontend/tests/` de la versión a probar.
   - **Con el defecto** (`46c5370`): búsqueda Ambato → Quito para una hoja publicada → `GET /api/v1/trips` HTTP 503 `SEARCH_UNAVAILABLE`, sin resultados y el mensaje «No se pudo comprobar la oferta…»; próximas salidas → HTTP 503. Carpeta `antes/`.
   - **Con el hotfix** (`83cfca1`): búsqueda → HTTP 200 con el viaje; próximas salidas → HTTP 200. Carpeta `despues/`.
7. **Compra completa con el hotfix:** desde el enlace «Ver asientos» del buscador, reserva de un asiento (`PENDING_PAYMENT`, asiento `RESERVED`), subida del comprobante dentro del plazo, aprobación por el oficinista de la cooperativa (reserva y asiento `SOLD`) y boleto con QR en «Mis boletos». Archivos: `despues/informe-hotfix.json` y capturas.
8. **`v0.2.2`:** el tag no está publicado en el remoto. Un tag anterior sobre `2befe46` se eliminó porque no incluía el commit de versión. Según el plan aprobado, `v0.2.2` se publica después de las pruebas, la revisión Conforme y la fusión del PR #171, apuntando al commit de fusión en `main`.

Pendiente: revisión del CCC con esta evidencia, registro de la aprobación textual en el expediente, fusión del PR #171 y tag `v0.2.2` sobre el commit de fusión.

## 8. Registro

| Fecha | Estado | Evidencia |
|---|---|---|
| 29/11/2026 | Propuesto | Esta spec; reproducción comprobada sin commit |
| 30/11/2026 | Autorizado | David (CCC) eligió la opción A, comunicada por Edwin; pendiente de registro textual en el expediente |
| 30/11/2026 | Introducido | `77d5dd4b3436b9f1c2626c847778bc124d0b7f1d` · `trip-queries`: 2 fallidas y 6 superadas con el defecto; 8 de 8 con el cambio revertido (sin commit) |
| 30/11/2026 | Revertido y verificado en QA | Rama `hotfix/CRF-000068-corregir-filtro-publicados`; revert `5b579505c67931c40fee9d928b0c3d921c015e18`; búsqueda 8/8, compra comercial 10/10, confirmación de venta 4/4, lint/formato y 2.237 unitarias en verde. Suite completa con dos fallos de integración; véase §7. Tag y evidencias externas pendientes. |
| 01/12/2026 | Verificación ampliada para el CCC | `83cfca1`: lint, formato, 2.237 unitarias y 750/750 de integración con base limpia. Fallo de reversión previo y dependiente del orden, reproducido en `12b5f05`. Márgenes de tiempo de `migration-catalog`/`bus-photo-storage` medidos. Capturas antes (503) y después (200), compra completa hasta el boleto QR. Ver §7.1 y `docs/evidence/CRF-000068`. Tag pendiente de Conforme y fusión. |

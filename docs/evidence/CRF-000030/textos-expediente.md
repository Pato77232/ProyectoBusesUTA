# CRF-000030 · Textos para el expediente (T1a a T7)

Rama `feature/CRF-000030-modulo-usuario-chofer` · 04/12/2026. T6 `a4f58a6`, T5 `2050d62`, T7 `24b66cb` y el commit de documentación que registra este archivo.
Los commits todavía no están en GitHub: hay que hacer push y abrir el PR antes de registrar las referencias de Git.

**Estado real:** T1a a T7 están implementadas y probadas. Se cumplen los seis criterios de aceptación. Falta registrar las respuestas a las condiciones del CCC (D1) para que David las confirme.

---

## 1. Actividades (Trabajo → «Agregar actividad»)

Estado de todas: **Completada**. El campo de horas queda para que lo llene quien hizo el trabajo.

| # | Actividad realizada | Evidencia |
|---|---|---|
| 1 | Redactar la spec de CRF-000030 con las decisiones D1–D5 y habilitar el rol chofer en las reglas del proyecto. | `c520391` · `docs/specs/CRF-000030.md` |
| 2 | T1a: agregar el rol `DRIVER` como rol de cooperativa y el alta de choferes por el administrador de la cooperativa (`POST /api/v1/auth/drivers`), con migración que admite `DRIVER` y se niega a revertir si hay choferes. | `67784ed` · `backend/migrations/1794620000000-driver-role.js` |
| 3 | Registrar la evidencia de pruebas de T1a. | `bb29d6d` · `docs/evidence/CRF-000030/pruebas.txt`, `integracion.txt` |
| 4 | Integrar `develop` en la rama antes de T1b. | `514746b` |
| 5 | T1c y T3 (backend): asignar un chofer a cada viaje publicado de la hoja de ruta; el chofer inicia su viaje desde 60 minutos antes de la salida hasta la llegada y lo finaliza una sola vez. Migración con dos tablas nuevas y reversión protegida. | `432df81` · `backend/migrations/1794630000000-trip-driver-operations.js` |
| 6 | T1b: pantalla del administrador para crear choferes, enlazada desde el menú «Cooperativa → Choferes» y desde la tarjeta «Personal». | `fee31a7` · `frontend/pages/choferes.html` |
| 7 | T1c y T2 (frontend): pantalla «Asignar choferes» de la hoja publicada y panel «Mis viajes» del chofer con los botones Iniciar y Finalizar; destino de inicio de sesión y menú propios del chofer. | `749d845` · `frontend/pages/choferes-hoja.html`, `viajes-chofer.html` |
| 8 | Registrar la spec y la evidencia de T1b a T3. | `cc894bf` · `pruebas-t1b-t3.txt`, `integracion-t1b-t3.txt` |
| 9 | Integrar `develop` con CRF-000069 (validación de abordaje) y renombrar las dos migraciones locales para que corran después de las de develop (autorizado por Edwin). | `075e586` |
| 10 | T4 (backend): el chofer valida el QR del boleto solo en su viaje asignado y en curso; un boleto de otro viaje responde como inexistente. Al finalizar el viaje se cierra el abordaje para todos (decisión de Edwin). | `e353cca` · `backend/src/modules/tickets/application/validate-boarding.js` |
| 11 | Corregir la imagen Docker del frontend, que no publicaba la pantalla de abordaje de CRF-000069 (`validar-abordaje.html`, `boarding.css`). | `653d78c` · `frontend/Dockerfile` |
| 12 | T4 (frontend): la pantalla de abordaje admite al chofer y se abre desde su viaje en curso con el botón «Validar abordaje». | `0746d23` · `frontend/src/tickets/boarding-core.js` |
| 13 | Registrar las decisiones y la evidencia de T4. | `ac5ffae` · `pruebas-t4.txt`, `integracion-t4.txt` |
| 14 | T6: hoja de pasajeros de solo lectura para el chofer asignado, con nombre, número de asiento y estado (abordó, pendiente, no abordó); al finalizar el viaje, los boletos sin abordaje se presentan como «No abordó». Sin cédula, correo ni QR. Enlace desde «Mis viajes». | `a4f58a6` · `get-driver-passenger-manifest.js`, `frontend/pages/hoja-pasajeros-chofer.html` |
| 15 | T5 (backend): venta a bordo de un asiento por el chofer con el viaje en curso, pasajero `ONBOARD` sin datos personales, tarifa del tramo sin descuentos, cobro en efectivo idempotente y boleto con QR usable en el abordaje. El chofer puede vender aunque ya pasó la hora programada de la parada (decisión de Edwin). | `2050d62` · `bookings/application/driver-onboard-sales.js`, `route-sheets/application/create-trip-queries.js` |
| 16 | T5 (frontend): pantalla «Venta a bordo» con tramo, asiento libre, total a cobrar y boleto con QR imprimible; enlace desde el viaje en curso. | `2050d62` · `frontend/pages/venta-a-bordo.html` |
| 17 | T7: reporte imprimible del viaje finalizado para el chofer asignado: ruta, bus, chofer, inicio y fin, totales (vendidos, abordaron, no abordaron, ventas a bordo y efectivo) y lista de pasajeros. | `24b66cb` · `tickets/application/get-driver-trip-report.js`, `frontend/pages/reporte-viaje-chofer.html` |
| 18 | Registrar las decisiones y la evidencia de T5, T6 y T7. | commit `docs(chofer): registra T5 a T7…` · `pruebas-t5-t7.txt`, `integracion-t5-t7.txt` |
| 19 | Integrar `develop` (CRF-000043 y CRF-000065) para resolver los conflictos de la PR #205 y renombrar las dos migraciones del chofer, sin cambiar su contenido, para que corran después de las de develop. | commit `merge(chofer): integra develop…` · `backend/scripts/migration-catalog.js` |

---

## 2. Módulos modificados (Trabajo → «Registrar módulo»)

Los cuatro están autorizados por el CCC.

| Módulo | Operación | Descripción |
|---|---|---|
| Autenticación y usuarios | Modificación | Nuevo rol `DRIVER` de cooperativa: exige cooperativa, no inicia sesión si la cooperativa está inactiva y no recibe permisos de otros roles. Alta de choferes por el administrador de la cooperativa (API y pantalla). Destino de inicio de sesión y menú propios del chofer. |
| Hojas de ruta | Modificación | Asignación de un chofer por viaje publicado; panel del chofer; inicio dentro de la ventana de salida y fin único del viaje (migración con `route_sheet_trip_drivers` y `route_sheet_trip_operations`). Lectura del estado y los datos del viaje para Boletos. Lectura del viaje para la venta a bordo sin el cierre por hora de salida, solo para el chofer. |
| Reservas y pasajeros | Modificación | Pasajero `ONBOARD` sin datos personales y venta a bordo del chofer (cotización, reserva idempotente, cobro en efectivo). Lectura de los pasajeros vendidos de un viaje para la hoja y el reporte. |
| Boletos QR e historial | Modificación | Validación del QR por el chofer en su viaje en curso; cierre del abordaje al finalizar. Boleto «Pasajero a bordo». Hoja de pasajeros (T6) y reporte del viaje (T7). La imagen del frontend publica la pantalla de abordaje. |

---

## 3. Enviar a pruebas (Observación)

> Entrega completa de CRF-000030: T1a a T7 (rol y alta de choferes, asignación por viaje, panel del chofer, inicio/fin del viaje, abordaje por QR, venta a bordo, hoja de pasajeros y reporte del viaje). Cubre los criterios 1 a 6. Rama feature/CRF-000030-modulo-usuario-chofer. Evidencia en docs/evidence/CRF-000030/.

---

## 4. Pruebas (las registra otro desarrollador)

Evidencia común: rama `feature/CRF-000030-modulo-usuario-chofer` · `docs/evidence/CRF-000030/`.

### C1 · Existe el rol chofer y ve solo sus viajes y hojas de ruta asignados
- **Esperado:** el administrador crea choferes de su cooperativa; el chofer inicia sesión, ve solo los viajes que tiene asignados y no accede a funciones de otros roles.
- **Obtenido:** el administrador crea el chofer y este inicia sesión; SYSTEM_ADMIN, CUSTOMER, CLERK y DRIVER no pueden crear choferes; el chofer no obtiene permisos de otros roles; con la cooperativa inactiva no inicia sesión. Con dos choferes asignados a viajes distintos, cada uno ve solo el suyo; no se asignan choferes ni viajes de otra cooperativa. Integración: driver-role 11/11, trip-drivers 7/7. Frontend: drivers 3/3, trip-drivers 4/4.
- **Estado:** Superada.
- **Evidencia:** `67784ed`, `432df81`, `fee31a7`, `749d845` · `pruebas.txt`, `pruebas-t1b-t3.txt`.

### C2 · Puede iniciar y finalizar un viaje
- **Esperado:** el chofer inicia su viaje desde 60 minutos antes de la salida hasta la llegada y lo finaliza una sola vez.
- **Obtenido:** inicia dentro de la ventana con la hora del servidor; se rechaza antes de tiempo, después de la llegada, dos veces o en un viaje ajeno; al iniciar se bloquea la reasignación; finaliza una sola vez y la base rechaza un fin anterior al inicio. Unitarias 18/18, integración 7/7, frontend 8/8.
- **Estado:** Superada.
- **Evidencia:** `432df81`, `749d845` · `pruebas-t1b-t3.txt`, `integracion-t1b-t3.txt`.

### C3 · Puede validar un boleto escaneando su QR; un boleto ya usado se rechaza
- **Esperado:** el chofer valida el QR de un boleto de su viaje en curso y un segundo intento se rechaza.
- **Obtenido:** con el servidor real, el chofer valida el QR (HTTP 200, BOARDED, queda registrado como quien validó) y el segundo intento responde 409 ALREADY_BOARDED. Sin iniciar el viaje responde BOARDING_TRIP_NOT_IN_PROGRESS; con el viaje finalizado, BOARDING_TRIP_FINISHED, también para el oficinista y el administrador. El chofer de otro viaje recibe 404 sin datos del pasajero. Unitarias 14/14, integración 3/3, frontend 10/10.
- **Estado:** Superada.
- **Evidencia:** `e353cca`, `0746d23`, `653d78c` · `pruebas-t4.txt`, `integracion-t4.txt`.

### C4 · Puede vender un boleto a bordo si hay asientos libres
- **Esperado:** con el viaje en curso, el chofer vende un asiento libre del tramo en efectivo y entrega un boleto con QR, sin pedir datos del pasajero.
- **Obtenido:** con el servidor real, el chofer ve las paradas y tramos con precio, elige un asiento libre, cotiza $4,50 sin descuentos, crea la reserva, cobra en efectivo y recibe el boleto con QR como «Pasajero a bordo»; el QR se valida en el abordaje y el asiento queda vendido. En la base no hay nombre, cédula, fecha de nacimiento ni contacto. Un reintento con la misma clave no vende ni cobra dos veces; dos ventas simultáneas del mismo asiento dejan una sola (201 y 409); con datos personales responde 400; sin el viaje en curso o con un viaje ajeno, 404; oficinista, administrador y cliente reciben 403. El precio a bordo coincide con el de un adulto sin beneficios en asiento normal y VIP. Unitarias 18 nuevas, integración 6/6, frontend 5/5.
- **Estado:** Superada.
- **Evidencia:** `2050d62` · `pruebas-t5-t7.txt`, `integracion-t5-t7.txt`.

### C5 · La hoja de pasajeros marca quién abordó y quién no
- **Esperado:** el chofer asignado ve nombre, asiento y estado de abordaje de su viaje; al finalizar, los boletos sin abordaje aparecen como «No abordó».
- **Obtenido:** con el servidor real, la hoja muestra «Abordó» para el boleto validado y «Pendiente» para el otro con el viaje en curso; al finalizar, el no validado pasa a «No abordó». La respuesta solo trae nombre, número de asiento y estado (sin cédula, QR ni identificador del asiento) y `Cache-Control: no-store`. Otro chofer recibe 404; oficinista, administrador y cliente, 403. Unitarias 4/4, integración con el servidor real 1/1 y con la prueba de CRF-000069, frontend superadas.
- **Estado:** Superada.
- **Evidencia:** `a4f58a6` · `pruebas-t6.txt`, `pruebas-t5-t7.txt`.

### C6 · Al finalizar puede generar el reporte del viaje
- **Esperado:** con el viaje finalizado, el chofer genera un reporte imprimible con los datos del viaje, los totales y los pasajeros.
- **Obtenido:** antes de finalizar responde 409 DRIVER_TRIP_REPORT_NOT_FINISHED. Al finalizar, el reporte trae ruta, placa, chofer, hora de inicio y fin, y los totales correctos del caso de prueba (3 vendidos, 1 abordó, 2 no abordaron, 1 venta a bordo, $4,50 en efectivo) con la lista de pasajeros, sin cédula. Otro chofer recibe 404; oficinista, administrador y cliente, 403. La página se publica en la imagen y se imprime sin cabecera ni botones. Unitarias 5/5, integración 1/1, frontend 2/2.
- **Estado:** Superada.
- **Evidencia:** `24b66cb` · `pruebas-t5-t7.txt`, `integracion-t5-t7.txt`.

**Resultado de la ronda:** Todas superadas.

**Suites completas (para observaciones generales):**
- Backend: lint sin errores; format:check solo avisa de `create-places.js` (previo en develop); unitarias 2670/2670.
- Frontend: 694/694; lint sin errores.
- Integración completa: 64 fallos de 940, ninguno en código de CRF-000030: son los mismos 12 archivos que ya fallaban en develop y en T4 (H2, H3 y H6). Todas las suites propias pasan.
- Imagen Docker del frontend: las pantallas nuevas responden 200 y sus scripts se ejecutan.

---

## 5. Revisión postimplementación (la hace otro desarrollador)

**Resumen de implementación:**
> Se implementó CRF-000030 completa (T1a a T7). El administrador de la cooperativa crea choferes (rol DRIVER) y les asigna cada viaje publicado. El chofer ve solo sus viajes, los inicia desde 60 minutos antes de la salida y los finaliza una sola vez; valida el QR del boleto en su viaje en curso; vende a bordo un asiento en efectivo sin datos del pasajero; consulta la hoja de pasajeros, que al finalizar marca quién no abordó; y genera el reporte imprimible del viaje. Al finalizar se cierra el abordaje para todos. Se agregaron dos migraciones con reversión protegida; T5 a T7 no agregan migraciones.

**Criterios cumplidos:** marcar 1 a 6.

**Condiciones del CCC:**
- Permisos del rol: cumplida. El chofer solo opera sus viajes asignados y no recibe permisos de otros roles. Evidencia: `driver-role.http.test.js` 11/11, `trip-drivers.http.test.js` 7/7, `driver-boarding.http.test.js` 12/12.
- Momento de «no abordó»: cumplida. Se registra automáticamente al finalizar el viaje, derivado del fin del viaje y de la marca de abordaje (D1). Evidencia: `driver-boarding.http.test.js` (hoja de pasajeros y reporte).
- Fecha de entrega: márcala solo cuando Edwin y David la hayan registrado en el expediente.

**Cumplimiento del plan de rollout:** Cumplido con desviaciones.

**Desviaciones encontradas:**
> 1. Las migraciones se renombraron (1794620000000-driver-role y 1794630000000-trip-driver-operations) para correr después de las de CRF-000069, CRF-000043 y CRF-000065 de develop; su contenido no cambió. 2. Se corrigió el Dockerfile del frontend, que no publicaba la pantalla de abordaje de CRF-000069 (H5). 3. Por decisión de Edwin, al finalizar el viaje el abordaje también se cierra para el oficinista y el administrador. 4. Con autorización de Edwin, tres pruebas del frontend que usaban DRIVER como rol de ejemplo desconocido ahora usan CONTROLLER (H4). 5. Por decisión de Edwin, la venta a bordo no se cierra a la hora programada de salida de la parada; Hojas de ruta tiene una lectura propia para ese caso, usada solo por el chofer. 6. La prueba de T6 en el archivo de CRF-000069 cambió su viaje de ejemplo por un identificador UUID y simula las consultas de viajes y asientos; la verificación con el servidor real está en la prueba propia del chofer.

**Incidencias pendientes:**
> Registrar en el expediente las respuestas a las condiciones del CCC (D1) para que David las confirme. H6: la prueba boarding.http.test.js de CRF-000069 deja boletos en la base y hace fallar otra suite según el orden; corresponde a CRF-000069. H2 y H3: suites de integración de develop con listas TRUNCATE desactualizadas.

**Recomendación final:**
> Aceptar CRF-000030 e integrar la rama en develop mediante PR, una vez registradas en el expediente las respuestas a las condiciones del CCC. Abrir solicitudes aparte para H6, H2 y H3.

**Evidencias:** `docs/evidence/CRF-000030/` (README, pruebas*.txt, integracion*.txt) · commits `c520391` a `ac5ffae`, `a4f58a6`, `2050d62` y `24b66cb`.

**Decisión de la revisión:** Conforme.

# CRF-000030 (C-30) · Módulo y usuario chofer — T1a a T7

- **Solicitud:** issue #152. Aprobada con condiciones por David (CCC). Responsable: Edwin.
- **Rama:** `feature/CRF-000030-modulo-usuario-chofer`, desde `develop` `8271631`.
- **Spec y decisiones D1–D5:** [docs/specs/CRF-000030.md](../../specs/CRF-000030.md). Aprobadas por Edwin el 03/12/2026. Las respuestas a las condiciones del CCC (D1) están pendientes de registrar en el expediente para que David las confirme.
- **Alcance de esta entrega:** T1a, que cubre el rol chofer y el alta de choferes por el administrador de la cooperativa. Cumple parcialmente el criterio 1, «existe el rol chofer»; la parte «ve solo sus viajes y hojas asignados» corresponde a T1c y T2.

## Qué cambió

| Cambio | Archivos |
|---|---|
| Regla del proyecto: el rol Chofer se habilita según CRF-000030 | `AGENTS.md`, `docs/business-rules.md` |
| `DRIVER` como rol de cooperativa: exige `cooperative_id`; no inicia sesión ni conserva la sesión si su cooperativa está inactiva | `auth/domain/identity.js`, `auth/application/login.use-case.js`, `auth/application/authenticate.use-case.js` |
| Alta `POST /api/v1/auth/drivers`, solo para `COOPERATIVE_ADMIN` y en su propia cooperativa | `create-driver.use-case.js`, `pg-auth.repository.js`, `auth-router.js`, `auth/index.js`, `domain/ports.md` |
| Migración `1794620000000-driver-role`: los CHECK de `users` admiten `DRIVER`. La reversión se niega mientras existan choferes. | `migrations/`, `scripts/migration-catalog.js` |
| Pruebas | `tests/unit/auth/driver-role.test.js`, `tests/integration/auth/driver-role.http.test.js`. Las pruebas del catálogo de migraciones se actualizaron para registrar la migración nueva. |

El chofer no recibe ningún permiso existente: todas las rutas autorizan por lista de roles y `DRIVER` no se agregó a ninguna.

## Pruebas existentes actualizadas

Estas pruebas fijan el catálogo y el esquema; toda migración nueva debe registrarse en ellas. Ninguna se desactivó ni se debilitó:

- `tests/unit/migration-catalog.test.js`: el catálogo pasa de 53 a 54 migraciones y se comprueba la posición exacta de `1794620000000-driver-role`.
- `tests/integration/migration-catalog.test.js`: al actualizar desde develop, los CHECK de `users` deben quedar exactamente con `DRIVER` después de `CLERK`. Sigue el mismo patrón que ya usaba para `ACCESSIBLE` en `bus_seats`.

## Resultados

Detalle en [pruebas.txt](pruebas.txt) e [integracion.txt](integracion.txt).

| Verificación | Resultado |
|---|---|
| `npm run lint` (backend) | Sin errores |
| `npm run format:check` | Solo avisa de `migrations/1794440000000-create-places.js`, que ya fallaba en develop |
| `npm run test:unit` | 2584/2584, incluidas 5 nuevas |
| Integración propia (`driver-role.http.test.js`) | 11/11 |
| Suite de integración completa, base limpia | Rama: 57 fallos de 905. Develop `8271631` con la misma base limpia: 56 de 894. Los 56 son los mismos (10 suites; causa: listas TRUNCATE sin tablas nuevas). |
| Único fallo extra | `commercial-totals-migration` «acreditaciones conserva auditoría…»: superó el límite de 20 s con la suite completa. Aislada pasa 3/3, con 7,2 s en la rama y 7,1 s en develop. Es la fragilidad de tiempo documentada en CRF-000068 §7.1. |

## Hallazgos

- H1. En el primer intento, la prueba propia dejaba un `DRIVER` en la base compartida. Como la migración se niega a revertir con choferes, las suites posteriores que revierten migraciones fallaban en cascada. Se corrigió: la prueba limpia sus choferes al terminar.
- H2 (previo, no corregido). En develop, 10 suites de integración fallan porque sus listas TRUNCATE no incluyen tablas recientes. Requiere su propia solicitud.

## T1b, T1c, T2 y T3 (432df81, fee31a7, 749d845, cc894bf)

| Tarea | Cambio | Archivos principales |
|---|---|---|
| T1b | Pantalla para crear choferes, enlazada desde el menú y la tarjeta Personal | `frontend/pages/choferes.html`, `src/admin/account-controller.js`, `admin-page.js`, `shell/role-nav.js`, `operaciones-cooperativa.html` |
| T1c | Asignación de chofer por viaje publicado (API y pantalla) | `route-sheets/application/use-cases/manage-trip-drivers.use-case.js`, `pg-trip-operation-repository.js`, `trip-driver.controller.js`, `route-sheet.routes.js`; `frontend/pages/choferes-hoja.html`, `src/route-sheets/trip-drivers-*.js`, `list-controller.js`, `list-view.js` |
| T2 | Panel del chofer con sus viajes | `operate-driver-trips.use-case.js`; `frontend/pages/viajes-chofer.html`, `src/driver/` |
| T3 | Inicio en la ventana de 60 min antes de la salida y fin | `domain/services/trip-operation-rules.js`, `domain/errors/trip-operation-errors.js` |
| Datos | Migración `1794630000000-trip-driver-operations`, sin FK y con reversión protegida | `migrations/`, `scripts/migration-catalog.js`, `domain/ports/trip-operation-ports.md` |
| Publicación | Páginas y `src/driver` en la imagen; pruebas y lint de `driver` en `package.json` | `frontend/Dockerfile`, `frontend/package.json` |

Pruebas existentes actualizadas para registrar la migración nueva (mismo patrón de CRF-000066): `tests/unit/migration-catalog.test.js` (55 → 56) y la lista de tablas nuevas de `tests/integration/migration-catalog.test.js`.

Resultados en [pruebas-t1b-t3.txt](pruebas-t1b-t3.txt) e [integracion-t1b-t3.txt](integracion-t1b-t3.txt). Resumen: backend unitarias 2610/2610, integración propia 7/7, frontend 675/675, lints limpios, imagen del frontend comprobada.

### Hallazgos de T1b–T3

- H3 (previo, de develop). `route-sheet-routes.test.js` falla desde la integración de develop: su TRUNCATE no incluye `cooperative_previous_logos` (CRF-000066). No se corrige aquí por estar fuera de alcance.
- H4. Tres pruebas del frontend usaban `DRIVER` como rol desconocido. Con autorización de Edwin se cambió solo el rol de ejemplo por `CONTROLLER`, y el chofer recibió destino de inicio, enlace de sesión y menú (spec §6). Su acceso se prueba aparte.

## T4 · Abordaje por QR del chofer (e353cca, 653d78c, 0746d23, ac5ffae)

Antes de T4 se integró develop con CRF-000069 (`075e586`). Las migraciones locales, nunca publicadas, se renombraron a `1794580000000-driver-role` y `1794590000000-trip-driver-operations` para correr después de `1794570000000-ticket-boardings`. Al resolver los conflictos de la PR #205 con develop (CRF-000043 y CRF-000065, que publicaron `1794580000000` a `1794610000000`), se renombraron otra vez, sin cambiar su contenido, a `1794620000000-driver-role` y `1794630000000-trip-driver-operations`.

| Cambio | Archivos |
|---|---|
| El chofer usa `POST /api/v1/tickets/boardings` solo con boletos de su viaje y solo con el viaje en curso; con el viaje finalizado nadie valida (decisión de Edwin) | `tickets/application/validate-boarding.js`, `domain/ticket-error.js`, `interfaces/ticket-router.js`, `tickets/index.js` |
| Lectura pública del viaje del chofer para Boletos | `route-sheets/application/create-driver-trip-queries.js`, `composition.js`, `server.js` |
| Pantalla de abordaje para el chofer y enlace desde su viaje en curso | `frontend/src/tickets/boarding-core.js`, `src/driver/driver-trips-page.js` |
| Publicación de `validar-abordaje.html` y `boarding.css` en la imagen | `frontend/Dockerfile` |

Resultados en [pruebas-t4.txt](pruebas-t4.txt) e [integracion-t4.txt](integracion-t4.txt). Resumen: backend unitarias 2643/2643, integración propia 3/3, frontend 685/685, lints limpios.

### Hallazgos de T4

- H5 (de develop, corregido aquí porque T4 lo necesita). La imagen del frontend no publicaba `validar-abordaje.html` ni `boarding.css` de CRF-000069: la pantalla respondía 404 en el contenedor. Conviene avisar a Shirley.
- H6 (de develop, no corregido). `tickets/boarding.http.test.js` (CRF-000069) deja boletos en la base. La migración `1794310000000-create-tickets` se niega a revertir con boletos, así que falla la siguiente suite que revierte migraciones: `seat-queries` o `pg-booking.repository`, según el orden. Se reprodujo en develop `96b4afc` sin CRF-000030. La solución, que la prueba de Shirley limpie sus boletos al terminar, corresponde a CRF-000069.

## T5, T6 y T7 · Venta a bordo, hoja de pasajeros y reporte (a4f58a6, 2050d62, 24b66cb)

| Tarea | Cambio | Archivos principales |
|---|---|---|
| T6 | Hoja de pasajeros de solo lectura para el chofer asignado: nombre (o «Pasajero a bordo»), número de asiento y estado; al finalizar, «No abordó» se deriva del fin del viaje sin marca de abordaje. Sin migración. | `tickets/application/get-driver-passenger-manifest.js`, `pg-ticket.repository.js`, `bookings/application/create-booking-ticket-queries.js`; `frontend/pages/hoja-pasajeros-chofer.html`, `src/driver/passenger-manifest*.js` |
| T5 | Venta a bordo: pasajero `ONBOARD` sin datos personales, tarifa del tramo sin descuentos, reserva idempotente, cobro en efectivo y boleto con QR. Vende mientras el viaje está en curso aunque ya pasó la hora de la parada (decisión de Edwin). | `bookings/application/driver-onboard-sales.js`, `interfaces/driver-onboard-sales-router.js`, `domain/passenger-manifest.js`, `commercial-booking-summary.js`, `sold-booking-ticket.js`; `route-sheets/application/create-trip-queries.js`, `domain/services/evaluate-commercial-trip.js`; `tickets/application/view-driver-onboard-tickets.js`; `frontend/pages/venta-a-bordo.html`, `src/driver/onboard-sale-*.js` |
| T7 | Reporte imprimible del viaje finalizado: datos del viaje, totales (vendidos, abordaron, no abordaron, ventas a bordo y efectivo) y pasajeros. | `tickets/application/get-driver-trip-report.js`, `route-sheets/application/create-driver-trip-queries.js`; `frontend/pages/reporte-viaje-chofer.html`, `src/driver/trip-report*.js` |
| Publicación | Las tres páginas en la imagen; enlaces desde «Mis viajes» | `frontend/Dockerfile`, `src/driver/driver-trips-page.js` |

Resultados en [pruebas-t6.txt](pruebas-t6.txt), [pruebas-t5-t7.txt](pruebas-t5-t7.txt) e [integracion-t5-t7.txt](integracion-t5-t7.txt). Resumen: backend unitarias 2670/2670, integración propia del chofer 12/12 con el servidor real, frontend 694/694, lints limpios. Integración completa: 64 fallos de 940, los mismos 12 archivos de T4; ninguno de CRF-000030.

Textos para registrar en el expediente: [textos-expediente.md](textos-expediente.md).

### Hallazgos de T5–T7

- H7 (corregido). La primera versión de T5 rechazaba toda venta: comparaba la cooperativa con un dato que la lectura del viaje no devuelve. Además, el chofer podía cobrar o abrir boletos de ventas de boletería, que comparten propietario `counter:` y llevan cédula; ahora solo opera ventas `ONBOARD`.
- H8 (corregido en la prueba). La prueba T6 añadida a `boarding.http.test.js` simula las consultas de viajes y asientos. Con el servidor real, el fixture usaba asientos inexistentes y la hoja respondía 500 (falla completa ante un mapa inconsistente, como pide el contrato). La prueba propia del chofer usa ahora los asientos reales del bus.
- H9 (proceso). [integracion-t6.txt](integracion-t6.txt) se corrió en el puerto 55433, que pertenece a otro clon, y registró 100 fallos. Se repitió en una base aislada recién creada: sin fallos nuevos.
- Pendiente fuera de alcance: la pantalla de boletería del oficinista muestra `fullName` y cédula; si abriera una venta a bordo (mismo propietario), no tendría esos datos. Solo ocurre si conoce el identificador de la venta.

## Pendientes

Registrar en el expediente las respuestas a las condiciones del CCC (D1) para que David las confirme. Push y PR. Avisar a Shirley de H5 y H6.

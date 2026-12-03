# CRF-000030 (C-30) · Módulo y usuario chofer — T1a a T4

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
| Migración `1794580000000-driver-role`: los CHECK de `users` admiten `DRIVER`. La reversión se niega mientras existan choferes. | `migrations/`, `scripts/migration-catalog.js` |
| Pruebas | `tests/unit/auth/driver-role.test.js`, `tests/integration/auth/driver-role.http.test.js`. Las pruebas del catálogo de migraciones se actualizaron para registrar la migración nueva. |

El chofer no recibe ningún permiso existente: todas las rutas autorizan por lista de roles y `DRIVER` no se agregó a ninguna.

## Pruebas existentes actualizadas

Estas pruebas fijan el catálogo y el esquema; toda migración nueva debe registrarse en ellas. Ninguna se desactivó ni se debilitó:

- `tests/unit/migration-catalog.test.js`: el catálogo pasa de 53 a 54 migraciones y se comprueba la posición exacta de `1794580000000-driver-role`.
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

## T1b, T1c, T2 y T3 (sin commit)

| Tarea | Cambio | Archivos principales |
|---|---|---|
| T1b | Pantalla para crear choferes, enlazada desde el menú y la tarjeta Personal | `frontend/pages/choferes.html`, `src/admin/account-controller.js`, `admin-page.js`, `shell/role-nav.js`, `operaciones-cooperativa.html` |
| T1c | Asignación de chofer por viaje publicado (API y pantalla) | `route-sheets/application/use-cases/manage-trip-drivers.use-case.js`, `pg-trip-operation-repository.js`, `trip-driver.controller.js`, `route-sheet.routes.js`; `frontend/pages/choferes-hoja.html`, `src/route-sheets/trip-drivers-*.js`, `list-controller.js`, `list-view.js` |
| T2 | Panel del chofer con sus viajes | `operate-driver-trips.use-case.js`; `frontend/pages/viajes-chofer.html`, `src/driver/` |
| T3 | Inicio en la ventana de 60 min antes de la salida y fin | `domain/services/trip-operation-rules.js`, `domain/errors/trip-operation-errors.js` |
| Datos | Migración `1794590000000-trip-driver-operations`, sin FK y con reversión protegida | `migrations/`, `scripts/migration-catalog.js`, `domain/ports/trip-operation-ports.md` |
| Publicación | Páginas y `src/driver` en la imagen; pruebas y lint de `driver` en `package.json` | `frontend/Dockerfile`, `frontend/package.json` |

Pruebas existentes actualizadas para registrar la migración nueva (mismo patrón de CRF-000066): `tests/unit/migration-catalog.test.js` (55 → 56) y la lista de tablas nuevas de `tests/integration/migration-catalog.test.js`.

Resultados en [pruebas-t1b-t3.txt](pruebas-t1b-t3.txt) e [integracion-t1b-t3.txt](integracion-t1b-t3.txt). Resumen: backend unitarias 2610/2610, integración propia 7/7, frontend 675/675, lints limpios, imagen del frontend comprobada.

### Hallazgos de T1b–T3

- H3 (previo, de develop). `route-sheet-routes.test.js` falla desde la integración de develop: su TRUNCATE no incluye `cooperative_previous_logos` (CRF-000066). No se corrige aquí por estar fuera de alcance.
- H4. Tres pruebas del frontend usaban `DRIVER` como rol desconocido. Con autorización de Edwin se cambió solo el rol de ejemplo por `CONTROLLER`, y el chofer recibió destino de inicio, enlace de sesión y menú (spec §6). Su acceso se prueba aparte.

## T4 · Abordaje por QR del chofer (sin commit)

Antes de T4 se integró develop con CRF-000069 (`075e586`). Las migraciones locales, nunca publicadas, se renombraron a `1794580000000-driver-role` y `1794590000000-trip-driver-operations` para correr después de `1794570000000-ticket-boardings`.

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

## Siguiente tarea

T6 ya puede empezar; T5 necesita definir el pasajero sin datos; T7 depende de T4–T6.

# CRF-000030 (C-30) · Módulo y usuario chofer — T1a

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
| Migración `1794570000000-driver-role`: los CHECK de `users` admiten `DRIVER`. La reversión se niega mientras existan choferes. | `migrations/`, `scripts/migration-catalog.js` |
| Pruebas | `tests/unit/auth/driver-role.test.js`, `tests/integration/auth/driver-role.http.test.js`. Las pruebas del catálogo de migraciones se actualizaron para registrar la migración nueva. |

El chofer no recibe ningún permiso existente: todas las rutas autorizan por lista de roles y `DRIVER` no se agregó a ninguna.

## Pruebas existentes actualizadas

Estas pruebas fijan el catálogo y el esquema; toda migración nueva debe registrarse en ellas. Ninguna se desactivó ni se debilitó:

- `tests/unit/migration-catalog.test.js`: el catálogo pasa de 53 a 54 migraciones y se comprueba la posición exacta de `1794570000000-driver-role`.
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

## Siguiente tarea

T1b es la pantalla del administrador para crear choferes. T1c, la asignación del chofer a cada servicio de la hoja de ruta. T4 sigue bloqueada hasta que PR #200 (CRF-000069) esté en develop.

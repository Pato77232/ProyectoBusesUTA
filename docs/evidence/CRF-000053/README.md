# CRF-000053 / C-15 — implementación y evidencias

1 de diciembre de 2026, America/Guayaquil. Responsable: Pablo; asistencia de Codex. Rama `feature/CRF-000053-catalogos-buses`, base `origin/develop` `33faacf`. Pablo autoriza posteriormente cinco commits y push a la rama remota homónima; la publicación se confirma contra el SHA remoto al entregar. Sin PR, integración ni despliegue de C-15. El trabajo continúa en el worktree existente `pr163-resolver-conflictos/ProyectoBusesUTA`, sin modificar la rama de CRF-54.

## Comportamiento entregado

Administración General crea, renombra, desactiva y reactiva marcas de carrocería y modelos/opciones de chasis desde `/pages/catalogos-buses.html`, enlazada desde Cooperativas. Los nombres se normalizan NFC y son únicos por clase sin distinguir mayúsculas; no se eliminan físicamente.

La cooperativa elige valores activos mediante selectores. El VIN/número de chasis físico, la placa y el número de unidad siguen ingresándose por bus. La opción de chasis no reemplaza al VIN. El color sigue siendo un dato propio de la unidad; no se impone un catálogo de colores sin requisito definido. La condición del CCC sobre identificadores tiene decisión técnica documentada en la spec, pendiente de confirmación humana formal.

Al registrar se valida el catálogo antes de preparar archivos y se revalida dentro de la transacción con bloqueos `FOR SHARE`. Una desactivación concurrente confirmada impide el alta. Se conserva el texto de marca y modelo que tenía el bus: renombrar/desactivar no cambia sus datos. El backend exige selección válida por HTTP; los puertos internos mantienen compatibilidad con fixtures/registros históricos sin modelo. La composición productiva inyecta siempre la validación de catálogos.

Los catálogos se crean vacíos en instalaciones nuevas; Administración General debe cargar las opciones reales antes de registrar buses. No se incorporan nombres comerciales ficticios en producción ni se infieren modelos a partir del VIN histórico. No hay nuevas dependencias ni cambios de versiones. Se añade una migración nueva y su registro; las migraciones anteriores permanecen intactas.

## Resultados finales

| Verificación | Resultado |
|---|---|
| Lint backend y formato de `src`, `scripts`, `migrations` | Aprobados; `backend-quality.log`. |
| Lint frontend | Aprobado; `frontend-lint.log`. |
| Suite frontend | 583 aprobadas, sin fallos; `frontend.log`. |
| Regresión de Flota: ocho suites con PostgreSQL real | 109 aprobadas, sin fallos; `fleet-regression.log`. |
| Actualización desde la base anterior y protección del rollback | Aprobada; incluida en las 109 y también documentada en `catalog-migration.log`. |
| Chrome con nginx, Express, PostgreSQL y cuentas reales de QA | Aprobado; `browser-report.json`, `browser.log` y capturas. |
| Unitarias backend globales | 2441 aprobadas y una fallida, reproducida en `develop`; `backend-test.log` / `backend-unit.log`. |
| Integración backend global | 570 aprobadas y 254 fallidas, 56 suites aprobadas/25 fallidas; `backend-integration.log`. Fallos restantes reproducidos en la base. |

El comando `npm test` termina tras el fallo unitario porque encadena unitarias e integración con `&&`. La integración general se ejecutó también por separado. No se omiten fallos ni se suman los resultados de ejecuciones repetidas.

## Alcance de las 109 integraciones

- CRUD permitido para ambas clases, normalización, duplicados incluso inactivos, reactivación y separación de clases.
- Autenticación, roles y CSRF reales; la cooperativa solo consulta activos y no gestiona opciones. La lectura no expone registros privados de otras cooperativas.
- Rechazo HTTP de marca libre y modelo ausente, sin buses, fotos ni archivos parciales.
- Snapshot histórico de marca/modelo, aislamiento de la ficha del bus y rechazo de referencias inexistentes o de la clase equivocada.
- Desactivación confirmada mientras un alta espera un bloqueo: se rechaza y revierte sin crear el bus.
- Migración desde las 43 migraciones de la base: no modifica datos anteriores y añade modelo nulo. Down sin asignaciones conserva los buses; down con asignaciones se rechaza para no perder historia.
- Regresión del registro, fotografías, inventario, plantillas personalizadas, tipos y migraciones de Flota.

## Adaptaciones de pruebas existentes

No se eliminan pruebas ni se rebajan sus aserciones funcionales. `fleet-bus.js` ofrece preparación opcional de catálogos solo para escenarios que los requieren. Las suites HTTP de alta y plantillas personalizadas utilizan esta preparación, conservando sus comprobaciones previas. Los demás fixtures siguen representando registros históricos.

Las pruebas del catálogo de migraciones reconocen la migración nueva y verifican que los dos campos nuevos sean nulos en buses anteriores, manteniendo la comparación del resto de filas. La comprobación de claves foráneas de Flota incorpora únicamente la referencia a su propio catálogo y sigue excluyendo Reservas/viajes. Las pruebas de reversión de tipos usan `rollbackBefore` para probar esa migración concreta aunque haya migraciones posteriores; conservan sus comprobaciones de protección y datos congelados.

## Incidencias de la base

Se extrajo `origin/develop` `33faacf` sin editarlo y se ejecutaron sus pruebas en otra base efímera. La base ya presenta fallos de composición y regresiones asociadas a frecuencias/grupos:

- Unitarias dirigidas de la base: tres fallos en `server.test.js` y `migration-catalog.test.js`. El catálogo global de la base contiene 43 entradas mientras ciertas expectativas todavía describen 42. Las expectativas relacionadas con el catálogo se actualizan como parte de C-15; el fallo ajeno de composición del servidor se conserva documentado.
- Integración global de la base: 562 aprobadas y 255 fallidas, 53 suites aprobadas y 26 fallidas (`develop-base-integration.log`). Incluye fixtures que omiten `frequencies.bus_group_id`, adaptadores sin `findActiveByBusGroupId` y pruebas que asumen la última migración de una versión anterior.

La ejecución amplia intermedia de C-15 detectó además preparaciones antiguas de Flota incompatibles con el contrato nuevo; se corrigieron y las ocho suites dirigidas finales aprobaron. `backend-integration-before-fixtures.log` conserva esa ejecución y no representa el estado final. La comparación final por nombre de suite y prueba no encuentra fallos nuevos frente a la base. La base tenía 255 integraciones fallidas y la rama final conserva 254: la preparación por migración objetivo resuelve una prueba anterior de tipos. Se registran resultados y nombres en `verification.json`. No se modifica código ajeno de Frecuencias, Hojas de ruta o Reservas para ocultar esos fallos.

## Recorrido y revisión visual

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node frontend/tests/bus-catalogs-smoke.cjs
```

El script crea y retira un stack Docker propio sin leer `.env`, con cuentas y foto ficticias. Comprueba creación por Enter, edición, desactivación/reactivación, duplicado conservando el nombre, Tab entre controles, selectores y alta real con foto y asientos. Dos perfiles independientes representan Administración General y la cooperativa; la desactivación ocurre mediante la API real del administrador mientras el formulario de la cooperativa sigue abierto.

Tras rechazar la selección obsoleta se comprueba conservación del VIN y foto, actualización de listas, ausencia de un segundo bus y lectura del modelo histórico del primero. Se verifica ausencia de desbordamiento horizontal a 360/1280 px y presencia de acciones con zoom CSS al 200 %. Capturas `admin-360.png`, `admin-1280.png`, `form-360.png`, `form-1280.png`, inspeccionadas visualmente. La primera revisión detectó una ruta incorrecta a Bootstrap; se corrigió y se repitió el recorrido. No se acredita lector de pantalla, otros navegadores, zoom nativo ni pruebas con personas.

Backend de QA Node 24.21.0; Chrome controlado desde Node 26.4.0 del host. Integraciones en PostgreSQL 17 efímero, bases terminadas en `_test`; el stack visual utiliza la imagen PostgreSQL declarada por el proyecto. No se alteraron bases interactivas ni se registraron secretos.

## Rollout y revisión pendientes

Aplicar la migración junto con el backend y frontend del cambio. Cargar marcas/modelos reales con Administración General; verificar una alta de cooperativa y la lectura de un bus anterior. No deshacer la migración cuando existan asignaciones: el guard lo impide. El despliegue y la confirmación formal de la condición C1 no forman parte de las pruebas locales. Revisión humana e integración pendientes.

Propuesta de commits: spec; backend de catálogos y persistencia; interfaz y selectores; pruebas y recorrido; evidencias/estado. Todos con `Refs: docs/specs/CRF-000053.md`. Pablo autorizó posteriormente estos cinco commits y su publicación; el SHA local y remoto se comparan al entregar.

Entornos Docker de Chrome y PostgreSQL de integración retirados después de completar las verificaciones. Sin procesos de QA propios pendientes.

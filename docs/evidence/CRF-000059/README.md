# CRF-000059 · Evidencia local

## Alcance

Implementación en `feature/CRF-000059-gestion-cooperativas`, creada desde
`develop` en `33faacf`. La baja es lógica: conserva cooperativa, cuentas y
registros; oculta sus viajes de la oferta pública y bloquea el acceso de sus
administradores/oficinistas hasta reactivarla. Se añadió edición, detalle y
estado visible a la administración.

El cambio también requiere Autenticación y Búsqueda. Estos módulos exceden la
aprobación original de Cooperativas y quedan sujetos a decisión del CCC antes
de abrir el PR. No se registran aquí como alcance aprobado.

## Verificaciones aprobadas

- `backend/`: `npm run lint` y `npm run format:check`.
- `backend/`: 165/165 unitarias dirigidas en Tenants, Auth, Search y catálogo
  de migraciones.
- `backend/`: `tests/integration/cooperatives.test.js`, 27/27; consulta,
  edición, inactivación/reactivación, preservación de cooperativa/cuenta,
  bloqueo de sesión/login y rechazo de nuevas cuentas operativas.
- `backend/`: `tests/integration/route-sheets/trip-queries.test.js`, 8/8;
  búsqueda y próximas salidas ocultan/restauran la oferta según el estado de
  la cooperativa.
- PostgreSQL temporal: las 44 migraciones aplicaron correctamente. La prueba
  `down de estado de cooperativa` confirma que una cooperativa INACTIVE impide
  revertir la migración y que la fila/esquema se conservan. Tras reactivarla,
  `down` sí revierte la columna y conserva la cooperativa.
- PostgreSQL temporal: actualización de una base histórica con cooperativas
  conserva las filas y las nuevas reciben `status='ACTIVE'`.
- `frontend/`: `npm run lint` y la suite, 583/583 pruebas.

## Límites observados

- La suite unitaria backend completa dio 2.421 aprobadas y 1 fallida
  (2.421/2.422). El único fallo está en el test no modificado
  `tests/unit/server.test.js`: su expectativa omite `busGroupQueries`, aunque
  la composición actual de `server.js` sí lo entrega.
- La suite de integración completa no quedó aprobada. Varias suites ajenas a
  este cambio usan fixtures de frecuencias sin `bus_group_id`, obligatorio en
  el esquema actual; algunas pruebas históricas de migraciones también exceden
  el timeout de 20 segundos. Se actualizó y aprobó la suite `trip-queries`
  afectada por esta tarea, sin ampliar el arreglo a todos esos fixtures.
- Se ejecutaron patrones dirigidos de actualización histórica: dos pruebas
  pasaron y dos pruebas largas excedieron el timeout configurado. La prueba
  específica del CRF para el upgrade con cooperativas sí pasó.
- No se hizo una revisión visual manual del navegador, teclado, móvil ni zoom.

La base PostgreSQL fue temporal y de pruebas; no se leyó `.env`. No se creó ni
fusionó un PR, no se publicó versión y no se desplegó el cambio. Falta la
decisión del CCC sobre los módulos adicionales y la revisión humana.

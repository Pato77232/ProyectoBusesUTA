# PR #163 — resolución con develop, 30 de noviembre de 2026

Autorizada por Pablo: resolución de conflictos, un commit de integración y push a `feature/CRF-000050-gestionar-tipos-personalizados-de-asientos`. Parte de `29e47fc` e incorpora develop `93f63d0`, que contiene C-12 y C-08. [Spec, sección 15](../../specs/CRF-000050.md).

## Resolución

- Catálogo ordenado de 42 migraciones; renumeración de tipos a `1794410000000` sin modificar contenido, detrás de plantillas `1794400000000`. Se mantiene intacta cada migración de develop.
- Alta de cooperativa, tipos y administrador en un solo cliente y transacción. Fallo del administrador revierte cooperativa/tipos; la prueba de éxito confirma cuenta y tipos persistidos.
- Unificación de limpiezas de pruebas para tipos/plantillas, conservando aserciones e integridad. Regresión de actualización desde las 41 migraciones actuales de develop con bus inactivo, asientos e historial preservados.
- Manejo de errores 404 de tipo y plantilla sin confundirlos con grupo eliminado. Conservados navegación, editor geométrico y selección de tipos.
- Registro de C-07 y evidencia de C-12 conservados. Checkout original y trabajo de CRF-000001 sin alterar.

## Verificación

Node 24.21.0 y PostgreSQL 16.13 exclusivos, base `busesuta_test` en memoria y red separada. Se restauraron las dependencias exactas del lock con `npm ci --ignore-scripts`; sin nuevas dependencias ni actualización del lock. Sin lectura de `.env` ni acceso a bases interactivas.

- Backend: `npm run lint`, `npm run format:check`, `npm test`.
- Frontend: `npm run lint`, `npm test`.
- Chrome C-07: `BROWSER_BIN=... QA_OUTPUT_DIR=... node frontend/tests/seat-types-smoke.cjs`.
- Chrome C-08: `BROWSER_BIN=... QA_PORT=18053 QA_OUTPUT_DIR=... bash docs/evidence/CRF-000051/reproducir-navegador.sh`.

Resultados finales: lint backend/frontend y formato backend aprobados; 2.314 pruebas unitarias backend (135 suites), 787 integraciones (79 suites) y 516 pruebas frontend aprobadas. La suite completa de integración tardó 204,893 s. La prueba de reversión de plantillas prepara explícitamente esa migración como objetivo, revirtiendo antes la migración posterior de tipos; conserva la comprobación de rechazo con diseños guardados y la de reaplicación sin pérdida de cooperativas. No se debilitaron guards ni aserciones. `git diff --check` aprobado. Ambos recorridos Chrome aprobados contra API real: catálogo y asignación múltiple, alta con tipos, edición/guardado/copia de plantillas y alta con diseño privado. Capturas separadas en `pr163-browser/` y `pr163-layout-browser/`, para conservar las evidencias históricas. Revisadas visualmente pantalla de asignación escritorio y editor móvil; no se certifica lector de pantalla ni otros navegadores. Los logs locales `.log` permanecen ignorados según el repositorio.

## Límites

Una base local que aplicó previamente la migración de tipos 179437/179439 requiere reconciliación de historial explícita antes de actualizar; no se modifica automáticamente. La prueba verifica una base procedente de develop actual. Revisión humana, integración de PR y despliegue pendientes. El SHA remoto se compara con el commit local después del push; no se utiliza force-push.

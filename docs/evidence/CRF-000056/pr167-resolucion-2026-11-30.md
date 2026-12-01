# PR #167 — resolución de conflictos, 30 de noviembre de 2026

Autorización de Pablo: resolver conflictos, crear un commit y hacer push a `feature/CRF-000056-listado-y-filtros-de-flota`. Base de C-26 `d4082f1`; develop incorporado `cd13450`.

## Cambios

Se unifican los registros de estado de C-26 y C-07 sin eliminar evidencia de otras tareas. El panel conserva Consultar flota y Plantillas de asientos, junto a Grupos, Registrar bus y Tipos de asiento. No se modifica la lógica del filtro, la validación ni la persistencia.

## Verificación de esta resolución

- Node 24.21.0: frontend lint aprobado y 526/526 pruebas aprobadas.
- Chrome C-26 contra nginx/Express/PostgreSQL reales en stack QA exclusivo: aprobado; resultado final en browser-report.json. Incluye entrada desde el panel, filtro, Todos, conteo, cambio de estado, detalle, vacío y acceso, 360/1280 px y zoom CSS 200 %. Desaparición de unidades y 503 usan lecturas simuladas expresamente.
- El backend es idéntico al árbol de `df08570` (`git diff df08570 origin/develop -- backend` vacío). Su evidencia de 2.314 unitarias y 787 integraciones pertenece a la ejecución anterior de PR #163, no a una nueva ejecución de PR #167. No se repiten suites sin cambios de backend.
- Comando frontend: `npm run lint` y `npm test` en Docker Node 24.21.0.
- Recorrido: `BROWSER_BIN=... node frontend/tests/fleet/bus-inventory-filter-browser.cjs`.
- Logs `.log` locales ignorados por la configuración del repositorio; reporte JSON y capturas disponibles en esta carpeta.

Sin modificación de `.env`, bases interactivas, esquema ni dependencias. Los recursos QA se retiran al terminar. Publicación por comparar contra SHA remoto al entregar; sin force-push ni merge de la PR hacia develop. Revisión humana e integración pendientes.

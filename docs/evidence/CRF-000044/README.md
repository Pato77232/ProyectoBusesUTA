# Evidencia — CRF-000044 / C-06

3 de diciembre de 2026. Rama local `feature/CRF-000044-permisos-hoja-ruta`.
Base comprobada: `bf8f2e6` (`origin/develop`). Implementación asistida con Codex.
Corte documental de la entrega: Pablo autorizó los cinco commits y el push a la rama remota del mismo nombre el 3 de diciembre de 2026. No acredita PR, despliegue remoto, integración ni aprobación humana de pruebas.

## Alcance verificado

- CLERK crea y consulta hojas propias, guarda programación y tarifas, confirma publicación.
- El intento de suministrar publishedBy en el body se rechaza; usuario/fecha proceden de sesión/servidor.
- Un reintento del administrador conserva usuario y fecha de la primera publicación del oficinista.
- La programación publicada rechaza modificaciones; otras cooperativas reciben 404.
- CUSTOMER/SYSTEM_ADMIN reciben 403; CSRF sigue obligatorio en escritura.
- Renovación y sustitución excepcional permanecen administrativas; la lectura de grupos no concede creación de grupos.

## Pruebas específicas

| Verificación | Resultado |
|---|---|
| Backend, todas las unitarias, Node 24 | 2579/2579 |
| API real PostgreSQL: aceptación de CRF-44 | 7/7; otros 186 casos no seleccionados, no contados como aprobados |
| Regresión de API: 12 suites de hojas y consulta de grupos | 153/153; se excluyen las 3 suites con fallos de base ya reproducidos, que sí se ejecutan en la comprobación global |
| Frontend completo | 644/644 |
| Frontend, subconjunto de hojas | 87/87 |
| Lint backend y frontend | Aprobado |
| Formato de los 4 archivos de producto backend modificados | Aprobado |
| Formato global | Falla en `migrations/1794440000000-create-places.js`, preexistente y no editada |
| Chrome con API simulada | CLERK abre borrador; CUSTOMER/SYSTEM_ADMIN bloqueados; actor y fecha en Ecuador; renovación y gestión administrativa ocultas; 360/1280 sin desbordamiento, Tab y texto al 200 % |

La ampliación de texto usa tamaño raíz 200 %, no certifica todos los comportamientos del zoom del navegador. Tab comprueba foco alcanzable; no se afirma auditoría completa de teclado o accesibilidad. Las capturas contienen únicamente fixtures ficticios. La prueba de pantalla no usa el backend real: la persistencia y autorización reales se comprueban por HTTP en PostgreSQL.

Los reportes se conservan en [backend-general.log](backend-general.log), [api-aceptacion.log](api-aceptacion.log), [api-regresion.log](api-regresion.log), [frontend-general.log](frontend-general.log) y [chrome.log](chrome.log). Capturas: [360 px](oficinista-360.png), [1280 px](oficinista-1280.png) y [validación](validacion-oficinista.png).

## Reproducción

Desde la raíz, base efímera de `docker-compose.test.yml` (puerto 55433), con `--env-file /dev/null` para no leer `.env`. Las bases utilizadas terminan en `_test` y son exclusivas de esta revisión. No ejecutar contra bases reales.

Desde backend, con `NODE_ENV=test` y `DATABASE_URL` de la base efímera:

```sh
npm exec --yes --package=node@24 -- npm test
npm exec --yes --package=node@24 -- node node_modules/jest/bin/jest.js tests/integration/route-sheets tests/integration/fleet/bus-group.http.test.js --testNamePattern='CRF-44|oficinista consulta solo' --runInBand
```

Desde frontend: `npm test` y `npm run lint`. Desde raíz, con `BROWSER_BIN` apuntando a Chrome local:

```sh
node frontend/tests/route-sheet-permissions-smoke.cjs
```

El Node predeterminado del equipo era 26; backend exige 24. La instalación local carecía del binding nativo de resolución de Jest: se restauró desde el lock con `npm ci --ignore-scripts`, sin cambiar manifests/lock ni versiones del proyecto.

## Suite global y contraste de base

`npm test` completo: unitarias 2579 aprobadas; integración 838 aprobadas y 56 fallidas (78 suites aprobadas, 10 fallidas, 88 total). No se declara aprobado el comando global. Contraste completo de `bf8f2e6`, exportado sin cambios y con otra base efímera: 829 aprobadas y 60 fallidas (77 suites aprobadas y 11 fallidas; 889 casos). Los 56 nombres de pruebas fallidas de esta rama también fallan en la base; no aparecen nombres nuevos de fallo. La diferencia de cuatro fallos corresponde a los cuatro tests antiguos de rutas cuyo fixture se actualizó. La diferencia de cinco casos totales corresponde a las altas y sustituciones de contratos de esta CRF.

Reporte de base: [base-general.log](base-general.log). Los fallos afectan reversión de migraciones, fixtures que no incluyen nuevas referencias, creación conjunta en tipos de asiento y comparaciones de datos después de reaplicar migraciones. Su diagnóstico/corrección completa queda fuera del alcance; esta reproducción no certifica ausencia de otros defectos. Se reproducen ya en una exportación limpia de `bf8f2e6` los fallos de reversión comercial, reversión de rotación y limpieza de auditoría por claves externas. La comparación usa otra base aislada. No se modifican migraciones ni se eliminan aserciones para ocultar esos fallos.

La limpieza de la suite de rutas tocada se actualizó para incluir `cooperative_logos` y `route_sheet_versions`, conservando las aserciones y el guard de base de pruebas. Los tests que excluían al oficinista cambian explícitamente de contrato por esta CRF; se agregan positivos y se mantienen negativos para roles ajenos y CSRF.

## Organización de commits autorizada

1. `docs(hojas-ruta): define alcance y plan de CRF-000044` — spec.
2. `feat(hojas-ruta): habilita permisos y trazabilidad por rol` — backend y consulta auxiliar de grupos.
3. `feat(hojas-ruta): habilita revisión y validación al oficinista` — interfaz y navegación.
4. `test(hojas-ruta): verifica permisos y validación de CRF-000044` — pruebas y capturas.
5. `docs(hojas-ruta): registra resultados de CRF-000044` — evidencia y estado.

Pie común: `Refs: docs/specs/CRF-000044.md`. Los cuatro primeros commits son `8879696`, `387e1b5`, `8b61216` y `7929299`. El quinto incluye este reporte y los resultados de la spec. La publicación debe comprobarse comparando HEAD con `origin/feature/CRF-000044-permisos-hoja-ruta`; la autorización no sustituye esa comprobación.

La revisión local posterior se levantó en http://127.0.0.1:8082, con cuentas y hojas ficticias en un entorno Docker separado y temporal. Se comprobó API real: administrador/oficinista 200; cliente/administrador general 403; una hoja publicada por el oficinista conservó actor y fecha. Es preparación de revisión manual, sin afirmar pruebas de usuario ni despliegue remoto.

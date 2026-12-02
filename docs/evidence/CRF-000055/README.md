# CRF-000055 / C-20 — Datos y evidencias

1 de diciembre de 2026, America/Guayaquil. Responsable: Pablo, asistencia de Codex. Rama `feature/CRF-000055-datos-demostracion`; base `origin/develop` `33faacf`. Cinco commits y push autorizados posteriormente por Pablo; publicación a comprobar contra el SHA remoto al entregar. Sin PR, integración ni despliegue de C-20. Revisión humana pendiente.

## Entrega

Paquete de ocho unidades ficticias: dos base por categoría más dos adicionales de rutas largas (4/2/2). Se generan tres grupos, dos plantillas propias sin baño para cantonales/urbanos, imágenes PNG rotuladas como ilustración ficticia y los asientos mediante las APIs normales. Las unidades largas usan la plantilla base de dos pisos 2+1 y dos asientos VIP por unidad.

El comando `node backend/scripts/prepare-demo-fleet.js --plan` prepara un resumen sin DB ni credenciales. La biblioteca recibe un cliente autenticado y autorización demo explícita; comprueba la cooperativa, evita sobreescrituras y permite repetir/reanudar una carga compatible. No se implementa una regla permanente de mínimo/máximo de buses. El entorno real de demostración y su carga corresponden a CRF-000057.

Los datos se encuentran en `backend/demo/fleet/manifest.json`; contrato y procedimiento en `backend/demo/fleet/README.md`. No se añadieron dependencias, migraciones, endpoints, cambios de arranque ni reglas de producción.

## Resultados

| Verificación | Resultado |
|---|---|
| Preparación y CLI | Plan 4/2/2 sin escrituras; `plan.json`. |
| Unitarias propias | 21 aprobadas; `unit-directed.log`. |
| Regresión de Flota mediante servidor real | 90 aprobadas, cinco suites; `fleet-regression.log`. Incluye nueve escenarios nuevos de C-20. |
| Compatibilidad con CRF-53 publicada | Nueve escenarios aprobados en modo `required`; `catalog-compatibility.log`. |
| Lint y formato backend | Aprobados; `quality.log`. |
| Chrome con nginx/Express/PostgreSQL reales | Aprobado; `browser-report.json`, capturas y `browser.log`. |
| `npm test` general | 2435 unitarias aprobadas y tres fallidas, dos suites fallidas; no alcanza la integración general porque el script usa `&&`. `backend-test.log`. |
| Reproducción de fallos en la base | Los mismos tres fallos en `server.test.js` y `migration-catalog.test.js`, sobre `33faacf` sin modificar; `develop-base-unit.log`. |

Los resultados de ejecuciones repetidas no se suman. La integración general completa no se declara aprobada ni se reutilizan cifras de otras tareas como ejecución actual. Los tests de Flota y la publicación comprobada son pruebas nuevas de esta entrega.

## Lo que prueban los nueve escenarios nuevos

1. Se persisten ocho buses ACTIVE en grupos 4/2/2, ocho imágenes, 272 asientos y ocho posiciones VIP. Repetir no modifica las filas de buses ni crea grupos, imágenes o plantillas adicionales. Otro tenant no ve la flota.
2. Un grupo reservado con categoría incompatible se rechaza antes de crear recursos del paquete.
3. Una unidad desactivada no se reactiva ni permite dar por verificada la carga.
4. Una interrupción antes de la segunda alta conserva los cambios confirmados y permite reanudar hasta ocho sin duplicar.
5. Cambiar de identidad durante la preparación impide la primera escritura.
6. Los cuatro buses de rutas largas participan en la publicación real de una hoja con cuatro servicios y sus cuatro viajes persistidos. Se utilizan frecuencias con grupo, resolución ficticia, tarifa y programación reales de prueba. Cada bus vuelve mediante traslado para que el patrón diario respete continuidad y preparación.
7. Una colisión de VIN con una placa/unidad existente se rechaza y conserva íntegramente los buses anteriores.
8. La pérdida de respuesta después de guardar el primer bus no duplica ese registro al reanudar. `confirmedChanges` refleja solo respuestas confirmadas; se verifica que la base ya tenía el bus.
9. Verificar una carga vacía falla y no crea nada.

La fecha de programación de 2099 es un dato QA futuro fijo, no una promesa de servicio. Las frecuencias y sus resoluciones son ficticias; no se afirma autorización ANT real ni se crean servicios fuera del entorno aislado.

## Compatibilidad sin integrar CRF-53

Se extrajo el backend del commit publicado `863b983` a un directorio QA separado y se añadieron únicamente los archivos nuevos de C-20 para ejecutar las nueve integraciones con `C55_CATALOG_MODE=required`. Los catálogos ficticios se prepararon mediante una sesión SYSTEM_ADMIN de QA. La carga de flota se realizó con COOPERATIVE_ADMIN y obtuvo los IDs desde el catálogo activo.

Esta composición de archivos de prueba no es un merge, cherry-pick ni publicación de CRF-53 dentro de C-20. No se modifica ninguna de esas ramas con los archivos de la otra. La verificación posterior sobre el develop que finalmente integre C-15 sigue correspondiendo al rollout.

## Revisión visual

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node frontend/tests/demo-fleet-smoke.cjs
```

El script prepara un stack Docker propio y cuentas ficticias, monta explícitamente el paquete demo solo en ese stack y ejecuta la carga a través de las APIs. Chrome comprueba el inventario real de ocho activos, los filtros con conteos 4/2/2 y el detalle con la ilustración y los asientos. Se verifica ausencia de desbordamiento horizontal a 360/1280 px.

Capturas `inventario-360.png`, `inventario-1280.png`, `detalle-unidad.png`; imagen `unidad-ficticia.png`. Se inspeccionan visualmente; no se acredita rediseño de pantallas, pruebas con usuarios, lector de pantalla ni otros navegadores. La primera imagen tenía rótulos ilegibles por ausencia de fuentes en el contenedor: se sustituyeron por trazos vectoriales propios, sin instalar dependencias, y se repitió la conversión y el recorrido.

## Entorno y límites

Backend Node 24.21.0, PostgreSQL 16.13 efímero con bases terminadas en `_test`; navegador controlado desde Node 26 del host. Sin `.env` leído, credenciales reales, correos enviados ni bases interactivas modificadas. Los fallos iniciales de preparación QA —respuesta de login sin JSON, tipo numérico de tarifa y falta de traslado de regreso— se corrigieron antes de las verificaciones finales, sin alterar las reglas del producto.

Carga secuencial: no se garantiza exclusión distribuida entre dos ejecutores. No se simula una transacción global entre peticiones ni se borran registros para compensar una interrupción. La protección CSRF la proporciona el cliente autenticado, como en la aplicación; C-57 deberá confirmar entorno, identidad y autorización antes de invocar la biblioteca.

La condición del CCC pide confirmar si se espera regla permanente o datos de prueba. Se documenta el alcance demo del ticket y de la petición de Pablo; no se atribuye confirmación formal al docente, al equipo o al CCC. Pendientes: esa confirmación, revisión humana, integración y carga/validación en el entorno de demostración mediante C-57.

Recursos de Chrome y PostgreSQL de QA retirados al finalizar. Sin carga pendiente en ejecución.

## Verificación previa a publicación

La rama remota avanzó a `54a58c1` con CRF-53 integrada (#177). Se conservó el trabajo de C-20 y se avanzó la rama local directamente hasta esa base. Las cifras de las tablas anteriores describen la ejecución inicial sobre `33faacf`; no se reinterpretan como una nueva ejecución sobre la base actualizada.

Se adapta únicamente la preparación de QA para reconocer el esquema instalado y preparar catálogos con SYSTEM_ADMIN en el recorrido visual. La biblioteca de carga sigue exigiendo el modo explícito. Antes de publicar se repiten lint/formato, las nueve integraciones de C-20 con catálogos y Chrome; evidencia en `publication-check.log`, `browser-publication.log` y sección `publicationVerification` de `verification.json`. La suite general completa no se repite en esta etapa. Los cinco commits y el push están autorizados; SHA remoto por comprobar al entregar.

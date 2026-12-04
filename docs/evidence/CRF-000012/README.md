# C-12 / CRF-000012 — evidencia de pruebas

30 de noviembre de 2026. Prueba solicitada por Pablo y ejecutada con asistencia de Codex. Responsable de implementación documentado: Edwin. Issue [#134](https://github.com/Pato77232/ProyectoBusesUTA/issues/134), PR [#165](https://github.com/Pato77232/ProyectoBusesUTA/pull/165) abierta hacia develop al verificar.

## Versión probada y aislamiento

Commit exacto: `519c312970e7b65991bb0a7c4399f045d71776c4`, rama `feature/CRF-000012-alta-cooperativa`. La rama actual del usuario sigue en `2497752`, con cambios previos de C-01 conservados. Se exportó el commit mediante git archive a una copia temporal para probar el código de la PR sin cambiar la rama, fusionar ni trasladar modificaciones locales.

Se consultaron AGENTS.md, la skill guia-proyecto en rol de pruebas, TENANTS-02, RN-01/02/03, testing-database, calidad y DESIGN.md. No se cambió producto, dependencias ni migraciones. [Snapshot de la spec original](TENANTS-02-snapshot.md), conservado con sus criterios originales; este reporte añade los resultados de la prueba de Pablo asistida por Codex sin reescribir la rama del autor.

## Criterios y resultados

| Criterio de la issue | Resultado | Evidencia |
|---|---|---|
| Dos pantallas: cooperativa y cuenta del administrador | Aprobado: solo el paso correspondiente está visible; Volver conserva datos; foco al avanzar | Chrome, capturas paso 1 y paso 2 |
| Siguiente solo permite avanzar con paso 1 válido | Aprobado: nombre vacío, RUC corto y correo de contacto inválido impiden avanzar. Avanzar con datos válidos no guarda filas | Chrome + consultas PostgreSQL |
| Finalizar guarda ambos juntos | Aprobado: exactamente una cooperativa y una cuenta nueva, COOPERATIVE_ADMIN ligado al ID correcto; nueva cuenta inicia sesión; contraseñas limpiadas tras éxito | Chrome + PostgreSQL + sesión real por API; integración cooperatives.test.js |
| Fallo no deja registros parciales | Aprobado: correo ocupado revierte cooperativa, RUC ocupado no crea cuenta; conteos iguales antes y después; confirmación incorrecta tampoco escribe | Chrome + PostgreSQL; integración cooperatives.test.js |

Los conflictos se provocaron sobre datos ficticios de QA, conservando las filas preexistentes. La prueba HTTP de cooperativas también comprueba sesión, rol, CSRF, cuerpo estricto, contraseña no expuesta y concurrencia por RUC.

## Verificaciones completas

| Verificación | Resultado |
|---|---|
| Backend lint y formato | Aprobados |
| Backend unitarias | 2.276 aprobadas; 132 suites |
| Backend integración completa | **762 aprobadas y 1 fallida**; 74 suites aprobadas y 1 fallida |
| Frontend lint y suite completa | Aprobados; 495 pruebas |
| Frontend administración, selección dirigida | 14 aprobadas, incluidas en las 495 |
| Construcción de imágenes y recorrido específico Chrome | Aprobados; cuatro criterios funcionales |
| Reejecución dirigida sobre la base usada | 34 aprobadas y 2 fallidas, 3 suites |
| Mismas tres suites sobre una base nueva | 36/36 aprobadas |

### Incidencia de regresión

La prueba «la migración se revierte y reaplica sin alterar asientos» de `fleet/bus-seat-immutability.test.js` falló durante la suite completa al retirar migraciones posteriores. La reejecución de cooperativas, administradores e inmutabilidad sobre esa misma base reprodujo el fallo y también falló la reversión del índice de administrador en `cooperative-admin.test.js`. Esta segunda falla pertenece a la reejecución, no se suma al resultado de la suite completa.

El diagnóstico real del migrador en esa base aislada devolvió **P0001** en `1794090000000-booking-sale-lifecycle`. Su down protege ventas/rechazos persistidos. Esto apunta a residuos/aislamiento entre suites como causa del rechazo, no demuestra un defecto del alta conjunta. Se reaplicó el esquema con el migrador real y resultado correcto, sin editar historial, migraciones ni protecciones. Las mismas tres suites pasan 36/36 en `c12_fresh_test`, una base nueva independiente. Ese contraste respalda un problema de aislamiento/limpieza de fixtures entre suites; no elimina el fallo observado en la suite completa. Pendiente corregir la preparación de pruebas y repetir la suite completa. [Resultado de base nueva](targeted-fresh-db-results.json).

- [Fallo de la suite completa](full-suite-failure.txt).
- [Reejecución en base usada](targeted-used-db-results.json).
- [Diagnóstico de migraciones](migration-diagnostic.json).
- [Reaplicación del esquema](migration-restore.json).

No sumar las pruebas dirigidas a la suite completa: se solapan. Las cifras pertenecen al commit de C-12, no al commit actual de C-07 ni a los resultados históricos de C-01.

## Reproducción del navegador

Exportar el commit probado con `git archive` en un directorio temporal. Copiar el script [cooperative-registration-smoke.cjs](cooperative-registration-smoke.cjs) a `frontend/tests/cooperative-registration-smoke.cjs` dentro de esa copia, conservando los helpers y scripts propios del commit. Desde la raíz de esa copia ejecutar:

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' QA_OUTPUT_DIR=/tmp/c12-browser-evidence node frontend/tests/cooperative-registration-smoke.cjs
```

Configurar BROWSER_BIN según el navegador instalado. El script crea un stack QA exclusivo, puerto dinámico, usuario SYSTEM_ADMIN ficticio y perfil Chrome descartable; después retira sus propios recursos. La autenticación inicial usa la API real y cookies/CSRF del navegador. El flujo de alta sí usa la página real; no se sustituyen sus respuestas HTTP.

La suite backend usa Node 24.21.0 y PostgreSQL 16.13 con NODE_ENV=test, base terminada en _test y tmpfs del Compose de pruebas. Se ejecutaron `npm run lint`, `npm run format:check` y `npm test` en Docker, y lint/tests de frontend en el equipo. Docker Desktop estaba detenido; se inició para ejecutar las pruebas. No se leyó .env ni se actualizó o borró la base interactiva.

## Evidencia para el formulario

- [Cuatro registros completos y resultado general listos para copiar](formulario.md).
- [Reporte Chrome](browser-report.json).
- [Resumen de verificación](verification.json).
- [Paso 1 móvil](paso-1-360.png) y [escritorio](paso-1-1280.png).
- [Paso 2 móvil](paso-2-360.png) y [escritorio](paso-2-1280.png).
- [Alta completa móvil](alta-completa-360.png) y [escritorio](alta-completa-1280.png).

Capturas representativas revisadas visualmente por Codex: paso 1 móvil, paso 2 escritorio y alta móvil. El script comprobó ausencia de desbordamiento en ambos anchos para los tres estados.

## Límites

El smoke heredado `test:admin` contiene una espera de login desactualizada, documentada por el autor en TENANTS-02; no se declara aprobado ni se cambió para obtener verde. La aceptación de C-12 se comprobó con el recorrido específico conservado en esta carpeta y autenticación real por API. No se probó aquí la navegación visual del formulario de login.

No se simularon fallos del motor o una caída de conexión durante COMMIT; la reversión se comprobó ante conflictos reales de integridad (correo/RUC duplicados). Sin lector de pantalla, zoom nativo al 200 %, despliegue externo o aprobación humana. El formulario del sistema de seguimiento no se envió; se proporcionan los textos sin inventar sus opciones internas.

Por indicación de Pablo, el formulario registra únicamente los cuatro criterios de aceptación de C-12: **Todas superadas**. No se incluye C12-REG-01 como un criterio adicional. La suite técnica completa mantiene su fallo de regresión documentado; no se declara toda la suite en verde. No implica cerrar el cambio ni aprobar una fusión. No se ejecutaron commit ni push.


## Publicación de evidencias

Pablo solicitó el commit y push de las evidencias a la rama de C-12. Este commit incorpora solo documentación, capturas, resultados y el script reproducible de esta ejecución; conserva el fallo de regresión y diferencia su resultado del formulario de aceptación. Las menciones anteriores a «sin commit/push» describen la ejecución de pruebas previa a esta autorización.


## Registro del trabajo documental — 30/11/2026

Las evidencias de aceptación quedaron publicadas en el commit `d683f98`. Para el seguimiento se registra la organización del reporte, capturas y textos de los cuatro criterios de C-12. Esta actualización aclara el trabajo documental realizado; no modifica Cooperativas ni Autenticación, no repite las pruebas y mantiene pendiente la incidencia de regresión descrita arriba.

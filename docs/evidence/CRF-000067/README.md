# CRF-000067 — pruebas y revisión postimplementación

Fecha: 1 de diciembre de 2026, America/Guayaquil. Verificación solicitada por
David para apoyar su trabajo como CCC y ejecutada con asistencia de Codex.
Este informe no sustituye su decisión humana ni registra acciones en el portal.

## Versión y entorno

- Rama `feature/CRF-000067-exportar-cooperativas-csv`.
- Commit revisado `69c5a664a9fe805d9d3d34cadb5e8ea7228ea7a2`.
- Base comparada `origin/develop`, `301e63e` después de actualizar referencias.
- PR [#173](https://github.com/Pato77232/ProyectoBusesUTA/pull/173), dirigida a develop.
- Criterios oficiales: resumen CRF-000067 generado el 1 de diciembre a las
  16:39 UTC, suministrado por David. No tiene condiciones adicionales del CCC.
- Windows, Node 24.22.2, PostgreSQL 16.13-alpine en contenedor exclusivo,
  almacenamiento temporal en memoria, puerto loopback y bases terminadas en
  `_test`. Solo cuentas y datos ficticios; no se leyó `.env`.
- Se restauraron las dependencias exactas mediante `npm ci --ignore-scripts`,
  sin cambiar package.json ni package-lock.json. La primera ejecución se detuvo
  porque faltaba `qrcode`; los resultados finales son los posteriores a restaurar
  las dependencias.
- Chrome con perfil efímero. API arrancada por `server.start`, frontend servido
  mediante un servidor HTTP temporal con proxy local; no se certificó la imagen
  Nginx ni un despliegue compartido o de producción.

## Resultados ejecutados

| Verificación | Resultado | Evidencia |
|---|---|---|
| ESLint backend | Superada | [backend-lint.log](backend-lint.log) |
| Prettier backend | Superada | [backend-format.log](backend-format.log) |
| ESLint frontend | Superada | [frontend-lint.log](frontend-lint.log) |
| Unitarias completas backend | 2.407/2.407, 140 suites | [backend-tests.log](backend-tests.log) |
| Integración completa backend | 820/821; 79 suites superadas, una fallida | [backend-tests.log](backend-tests.log) |
| CSV y permisos, ejecución específica | 12/12: siete unitarias y cinco integraciones | [focused-tests.log](focused-tests.log) |
| Frontend completo | 579/579 | [frontend-tests.log](frontend-tests.log) |
| Arranque API y descarga real en Chrome | Superada | [browser.log](browser.log), [resultado](browser-results.json), [pantalla](navegador.png) |
| Contenido del archivo descargado | BOM UTF-8; seis campos; ceros iniciales y caracteres especiales conservados en el archivo | [cooperativas.csv](cooperativas.csv), solo datos ficticios |
| Apertura e interpretación en Excel | Bloqueada, no superada | La herramienta informa ventana minimizada e impide completar la interacción incluso tras confirmar el usuario que está abierta |
| `git diff --check` antes de documentar | Superada | Ejecución sin salida ni errores |

### Fallo de integración y contraste

Falla `tests/integration/bookings/pg-booking.repository.test.js`, prueba
«la migración es reversible y reaplicable sin editar migraciones anteriores»,
al ejecutar `migrate.js down`. El fallo pertenece a archivos que no cambian en
esta PR. Eso no demuestra por sí solo que sea un fallo previo a la rama.

Se extrajo una copia temporal de develop `301e63e`, sin cambiar de rama, y se
ejecutó ese archivo en una base nueva: **16/16 superadas**. La misma ejecución
aislada sobre la rama actual y otra base nueva también dio **16/16**.
Evidencia: [base-regression.log](base-regression.log) y
[branch-regression.log](branch-regression.log). La causa del fallo en la suite
completa queda sin determinar; no se atribuye a un timeout ni se declara resuelta.
No se ejecutó la suite completa sobre la copia de develop.

### Hallazgo adicional: texto interpretable como fórmula

El dominio acepta `{ name: '=1+1', ruc: '1791000013001',
address: '@SUM(1,1)' }`. El exportador emite la celda `"=1+1"` sin neutralizar su
inicio. Se comprobó mediante invocación real de `createCooperativeData` y
`createCooperativesCsv`, sin modificar el código ni introducir datos en producción.

Ubicación: `backend/src/modules/tenants/interfaces/cooperatives-csv.js:16–17`.
Escapar comillas y separadores conserva la estructura CSV, pero no convierte
necesariamente una fórmula en texto. La ejecución de una fórmula dentro de Excel
**no se observó** en esta sesión. Es un hallazgo de revisión adicional, no un
nuevo criterio de aceptación aprobado por el CCC.

Antes de aprobar, acordar la representación segura de esos textos, implementar
la protección y probarla en la hoja de cálculo elegida. No recomendar usar
fórmulas `="..."` para conservar RUC o teléfonos.
Referencia técnica: [OWASP, CSV Injection](https://community.owasp.org/attacks/CSV_Injection).

Los ceros iniciales están presentes en el archivo. No se afirma que Excel los
conserve al abrirlo directamente: su conversión de tipos puede requerir importar
RUC y teléfono como texto. Referencia:
[Microsoft, conservar ceros iniciales](https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers).

## Ejecuciones para registrar en el expediente

Estos nombres son propuestas de registro, no IDs PRB ya creados.

| Campo | Prueba 1 | Prueba 2 | Prueba 3 | Prueba 4 |
|---|---|---|---|---|
| Nombre | Descarga desde Administración General | Contenido CSV y apertura en hoja de cálculo | Restricción de exportación por rol | Regresión completa del sistema |
| Descripción | Iniciar sesión con SYSTEM_ADMIN, abrir Cooperativas y pulsar Exportar listado CSV | Descargar catálogo ficticio con tildes, comas, comillas, salto de línea y ceros iniciales; comprobar bytes e importar en hoja de cálculo | Solicitar endpoint sin sesión y con CUSTOMER, COOPERATIVE_ADMIN y CLERK; contrastar SYSTEM_ADMIN | Ejecutar lint, formato, npm test backend y npm test frontend con PostgreSQL aislado |
| Criterio | 1. Hay un botón para exportar el listado a CSV | 2. El archivo incluye los campos definidos y se abre correctamente en una hoja de cálculo | 3. Solo el administrador general puede exportar | Plan de rollout, actividad 3: ejecutar la suite completa |
| Esperado | Acción visible al administrador y descarga efectiva | Seis columnas con datos correctos y lectura comprobada en hoja de cálculo | SYSTEM_ADMIN 200; sin sesión 401; los otros tres roles 403 | Suite completa sin fallos |
| Obtenido | Sesión ficticia autenticada; enlace visible; Chrome descargó cooperativas.csv | Archivo con seis campos, BOM UTF-8 y valores exactos; Excel no pudo comprobarse por bloqueo de la herramienta | Los cinco escenarios de integración pasaron; también pasó la protección del caso de uso | 2.407 unitarias backend y 579 frontend superadas; integración 820/821, falla reversión de migración de Reservas |
| Estado | Superada | Bloqueada | Superada | Fallida |
| Evidencia | browser.log; browser-results.json; navegador.png | cooperativas.csv; focused-tests.log; limitación descrita en este informe | focused-tests.log y backend/tests/integration/cooperatives-csv.test.js | backend-tests.log; frontend-tests.log; logs de lint y formato |
| Observaciones | Arranque real local de API; no es un despliegue compartido | No marcar superada la parte visual; revisar además el hallazgo de fórmulas | No se concedió acceso a ningún rol adicional | La prueba de Reservas pasa aislada en rama y base; causa dentro de la suite pendiente |

## Resultado de pruebas para registrar

- **Resultado:** Existen fallos.
- **Siguiente paso:** Revisión, si David quiere registrar inmediatamente la
  revisión postimplementación. La alternativa es enviar directamente a correcciones.
- **Incidencia detectada:** La integración completa registra un fallo en la
  reversión de migración de Reservas (820/821). La prueba pasa aislada en la rama
  y en develop; la causa dentro de la suite sigue pendiente. La apertura del CSV
  en Excel quedó bloqueada. Además, el exportador permite valores que comienzan
  con fórmulas sin neutralizarlos.
- **Observaciones:** Los escenarios específicos CSV y permisos pasan 12/12;
  Chrome descarga el archivo y el servidor arranca. No se declara la ronda
  completamente superada ni se autoriza fusión o despliegue mediante este informe.

## Revisión postimplementación para registrar

- **Resumen de implementación:** Se agregó exportación CSV del catálogo de
  cooperativas con seis campos, descarga UTF-8 con BOM y acceso exclusivo
  SYSTEM_ADMIN. La pantalla ofrece el enlace después de validar la sesión.
  No hay migraciones ni cambios de esquema en la PR.
- **Criterio 1:** Cumple. Enlace visible y descarga real comprobados en Chrome.
- **Criterio 2:** No marcar como cumplido todavía. El contenido del archivo está
  comprobado, pero falta completar su apertura en una hoja de cálculo.
- **Criterio 3:** Cumple. Respuestas 200/401/403 verificadas en integración.
- **Condiciones del CCC:** No hay condiciones adicionales en el resumen recibido.
- **Módulos modificados:** Cooperativas, su interfaz administrativa, pruebas y
  documentación. No se identificaron cambios funcionales fuera del módulo autorizado.
- **Cumplimiento del rollout:** Cumplido con desviaciones. Implementación y PR
  preparadas; la suite completa no está superada y la verificación visual está
  pendiente. Fusión y despliegue desde develop siguen pendientes conforme al
  orden del plan; no se presentan como actividades ya realizadas.
- **Desviaciones encontradas:** Hallazgo de fórmulas sin neutralizar y discrepancias
  de trazabilidad: ACT-1/MOD-1 todavía dicen que la rama carece de commits y citan
  TENANTS-02; la spec del cambio actual es docs/specs/CRF-000067.md. El enlace
  de especificación del resumen apunta a TENANTS-01 en main. Actualizar el expediente
  con la rama, commit, PR y spec actuales, conservando el historial.
- **Incidencias pendientes:** Diagnosticar el fallo en la suite completa;
  corregir y probar el tratamiento de fórmulas; verificar el CSV en hoja de
  cálculo; actualizar referencias del expediente y repetir las pruebas afectadas.
- **Backout:** Sigue siendo aplicable mediante reversión de la integración y
  redespliegue de la versión anterior. Esta PR no necesita down de migración.
  No se ejecutó backout ni se certifica una reversión en producción.
- **Recomendación final:** Devolver a correcciones. Conservar las pruebas
  superadas, adjuntar la evidencia y repetir las verificaciones pendientes sobre
  el nuevo commit antes de emitir Conforme.
- **Decisión propuesta:** Requiere correcciones.
- **Evidencia:** PR #173, commit 69c5a66 y este directorio de evidencia.

## Límites y cierre técnico

No se registraron resultados ni decisiones en el portal, no se aprobó la PR,
no se hicieron commits, push, merge ni despliegues. No se cambió la implementación,
ninguna prueba existente ni migración. La base temporal y el servidor de QA se
retiraron al concluir; la evidencia conservada contiene solo datos ficticios.

## Actualización posterior a la revisión de David — 1 de diciembre de 2026

### Corrección

Después del `pull --ff-only` de la rama remota (commit `64652e8`), se corrigió el serializador en el commit local `261c307`. Si una celda comienza con `=`, `+`, `-` o `@`, o con espacios/controles seguidos de uno de esos caracteres, se antepone un apóstrofo antes de entrecomillar y escapar la celda. El formato de seis columnas, BOM, CRLF, nombre de descarga y autorización no cambió.

Se añadieron pruebas nuevas sin modificar las existentes:

- Unitarias del serializador CSV: **3/3**.
- Integraciones del endpoint CSV y permisos: **6/6**.
- Suite unitaria backend: **2.408/2.408**.
- Suite frontend: **579/579**.
- ESLint backend/frontend, formato backend y `git diff --check`: **superados**.

### Regresión completa

La suite de integración backend, con PostgreSQL 16.13 temporal, Node `v24.15.0` y `NODE_ENV=test`, terminó con **816/822**; cinco suites fallaron:

1. `user-cooperative-integrity.test.js`: dos pruebas fallaron al ejecutar `migrate.js down`.
2. `fleet/bus-vip-seats.test.js`: timeout de 20 segundos en una prueba de reversión.
3. `fleet/bus-photo-storage.test.js`: timeout de 20 segundos en una prueba de almacenamiento.
4. `fleet/bus-group.repository.test.js`: fallo al ejecutar `migrate.js down`.
5. `bookings/receipt-expiration.test.js`: fallo al ejecutar `migrate.js down`.

Son áreas ajenas a Cooperativas. No se modificaron esas pruebas ni migraciones y no se comprobó si fallan en una base de desarrollo; la suite global **no está aprobada**. El fallo previo en `pg-booking.repository.test.js` no apareció en esta ejecución, pero eso no elimina los seis fallos actuales.

La protección se verificó en el contenido CSV devuelto por el endpoint; no se volvió a abrir el archivo en Excel, por lo que la interpretación visual y el criterio de apertura siguen pendientes. El reporte anterior, basado en `69c5a66`, se conserva como antecedente de la revisión previa a esta corrección.

El commit `261c307` es local. No se hizo push, fusión, despliegue ni actualización del portal; PR #173 todavía no contiene esta corrección.

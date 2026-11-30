# Evidencia de CRF-000051 / issue #130

Fecha: 29 de noviembre de 2026, America/Guayaquil. Base: develop `ca81f98ca92df5627ba6a0bae96f95501a3a348d`. Rama de trabajo: `feature/CRF-000051-editor-plantillas`. Implementación asistida por Codex. Pablo autorizó cinco commits y push a la rama homónima; revisión humana, PR, integración y despliegue pendientes.

## Entorno y separación

- Worktree propio creado desde origin/develop. El checkout anterior permanece en `feature/CRF-000050-gestionar-tipos-personalizados-de-asientos`, `2497752`, con sus cambios sin commit de #123 intactos.
- PostgreSQL `16.13-alpine` efímero con credenciales ficticias, datos en tmpfs y bases terminadas en `_test`. Ninguna conexión a la base interactiva; no se leyó `.env`.
- Runtime de validación: imagen `node:24.21.0-bookworm-slim`, conforme al proyecto. El Node del host es 26.4.0 y se usa solo para controlar Chrome mediante CDP.
- Dependencias del lock instalado con `npm ci` sin cambiar versiones ni archivos package/lock. Primer intento con enlace a dependencias del checkout anterior no pudo resolver el runner de Jest; no llegó a ejecutar pruebas. Se pasó a Node 24 aislado.

## Resultados

La ejecución final completa terminó sin fallos. [Salida backend](backend.log), [salida frontend](frontend.log), [comparación con develop intacto](develop-base.log) y [reproducción del navegador](navegador.log). Los intentos fallidos se describen abajo.

| Verificación | Resultado confirmado |
|---|---|
| Unitarias específicas Fleet, primer incremento | 298 aprobadas |
| Unitarias completas backend | 2.274 aprobadas, 132 suites |
| Integraciones completas backend | 769 aprobadas, 77 suites, 184,786 s |
| Lint y formato backend | Aprobados |
| Lint frontend y formato de archivos afectados | Aprobados |
| Nuevas integraciones HTTP propias | 4 aprobadas; servidor real, permisos/CSRF, aislamiento y concurrencia |
| Nuevas integraciones de persistencia/migración | 5 aprobadas, base aleatoria propia; versiones, FK, transacciones y down protegido |
| Frontend completo | 495 aprobadas |
| Chrome real + Nginx empaquetado + API + PostgreSQL | Flujo completo aprobado; script de reproducción también ejecutado satisfactoriamente |
| Revisión humana | Pendiente |
| Integración/PR/despliegue | Pendientes; ningún paso ejecutado |

## Escenario de navegador

Preparar datos ficticios con el fixture protegido `backend/tests/helpers/seat-layout-browser-fixture.cjs`, que solo permite `crf51_browser_test`. Ese fixture reinicia exclusivamente los datos de esa base QA para repetir el escenario.

El script `frontend/tests/seat-layouts-smoke.cjs` usa Chrome real en perfil efímero. Autentica un administrador ficticio, abre la página incluida en la imagen Nginx y comprueba:

1. Dos pisos y última fila de cinco asientos; rechazo del asiento central en una fila regular.
2. Colocar, mover, quitar, baño y hueco; renumeración activada con Enter real.
3. Guardar y recuperar tras recargar. Conteo de siete asientos en el ejemplo, cinco juntos al fondo del piso superior.
4. Otra edición actualiza antes que el borrador: respuesta 409, nombre conservado y guardado como copia nueva.
5. Teclado/Tab, foco y ausencia de desbordamiento horizontal a 360 y 1280 px, y zoom 200 %.
6. Elección de la copia en el alta, vista previa de ambos pisos y registro real de bus con una fotografía PNG sintética y siete asientos.

Capturas inspeccionadas visualmente por Codex: [360 px](browser/editor-360.png) y [1280 px](browser/editor-1280.png). [Resultado automático](browser/resultado.json). No son una prueba con usuarios ni una aprobación humana.

Para reproducir todo el entorno del navegador desde el checkout (Docker y Chrome instalados):

```bash
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
QA_PORT=18052 bash docs/evidence/CRF-000051/reproducir-navegador.sh
```

En Linux puede omitirse BROWSER_BIN si existe `google-chrome`. El script instala el lock dentro de su propio volumen, crea red/contenedores/base desechables, construye la imagen frontend, ejecuta el flujo y elimina únicamente esos recursos al salir. No carga archivos de entorno. `QA_OUTPUT_DIR` permite cambiar la carpeta de evidencia. Ejecutado con resultado aprobado.

## Regresión y diagnóstico de intentos

- Primer recorrido global: unitarias aprobadas; integración detectó cinco limpiezas explícitas que no incluían las tablas nuevas y una expectativa antigua del catálogo/tablas. Se añadieron las tablas y la entrada 41, conservando las comprobaciones funcionales y el prefijo histórico exacto. No se retiraron FK ni guards.
- En ese recorrido una reversión de prueba encontró una reserva SOLD/REJECTED persistida por otro escenario y se detuvo por el guard existente de `1794090000000`. El diagnóstico confirmó que la migración nueva sí se había revertido antes de llegar a esa protección. En develop intacto el recorrido completo dio 2.257 unitarias aprobadas y 759 integraciones aprobadas/1 fallida, exactamente la misma reversión. Se añadió `bookings` a la limpieza inicial de esa prueba de Fleet; no se modificaron sus aserciones ni ninguna migración histórica.
- El primer arnés nuevo de repositorio invocaba el migrador ESM dentro del VM de Jest; falló antes de probar persistencia. Se corrigió para usar el worker de Node existente, con las mismas expectativas de datos y errores. Las cinco pruebas aprobaron después.
- Una comparación simultánea tuvo timeouts de almacenamiento/viajes, además del arnés ESM aún sin corregir: 2.273 unitarias aprobadas y 762 integraciones aprobadas/7 fallidas. No se cambiaron los límites de tiempo. Se interrumpió un recorrido posterior para aplicar la corrección de aislamiento ya diagnosticada; no se presenta ese recorrido parcial como aprobado. La comprobación final usó base nueva, dependencias Linux en volumen y ninguna otra suite concurrente.
- Primer intento de navegador: contenedor backend sin dependencias disponibles. Otro intento rechazó la imagen mínima del fixture por decodificación; se sustituyó por un PNG sintético válido generado con canvas. Una repetición inmediatamente tras reiniciar backend no llegó a autenticar; se añadió espera de health al arnés. El script completo con entorno nuevo terminó correctamente, sin cambios a validaciones de producto para aceptar imágenes inválidas.

## Alcance adicional y seguimiento

Solo Fleet cambia comportamiento de negocio. Cinco pruebas existentes de Frecuencias/Hojas de ruta añaden las tablas nuevas a TRUNCATE; las aserciones de esos módulos se conservan. El catálogo de migraciones incorpora la migración nueva y exige las dos tablas. La navegación y Dockerfile frontend incluyen los recursos de la pantalla. [Entradas concretas, desviación propuesta y commits](seguimiento.md).

## Comandos de regresión

Con un PostgreSQL efímero propio accesible solo para QA, establecer `NODE_ENV=test` y `DATABASE_URL` a una base desechable con sufijo `_test`, y ejecutar con Node 24:

```bash
cd backend
npm ci
npm run lint
npm run format:check
npm test
```

Desde frontend, con las dependencias anteriores disponibles:

```bash
cd frontend
npm run lint
npm test
```

El test de persistencia crea su propia base aleatoria `crf51_<uuid>_test`, por lo que el usuario PostgreSQL efímero necesita permiso CREATEDB, como el usuario de la imagen oficial utilizado aquí. El fixture de navegador se ejecuta exclusivamente contra `crf51_browser_test`. No apuntar estas órdenes a una base interactiva.

Formato de archivos frontend nuevos comprobado con Prettier. Los dos JS previos del formulario/controlador y registrar-bus.html conservan `singleQuote: true`, ancho 100; el resto usa el formato existente de frontend. `git diff --check` verificado. Las pruebas existentes solo cambian preparación de datos o expectativas exactas del nuevo esquema; no se eliminan pruebas ni se relajan reglas.

## Cierre del entorno local

La ejecución final completa se hizo en `crf51_verified_test` sobre la instancia PostgreSQL efímera dedicada. Al terminar se retiraron los contenedores, red y volúmenes QA de esta tarea. Se retiraron también las dependencias Linux temporales instaladas en este worktree; para ejecutar herramientas nativas hay que instalar el lock con Node 24 y `npm ci`. El script de navegador instala sus dependencias dentro de su propio volumen. No se alteraron los contenedores interactivos ni las dependencias del checkout anterior.

`bus-seat-immutability.test.js` recibió únicamente formato después de aprobar la suite; no hubo cambios de comportamiento posteriores a la verificación. Revisión visual realizada por Codex, sin revisión humana ni aprobación del comité. No hay despliegue ni integración.

## Entorno de prueba manual solicitado por Pablo

Después del cierre de QA, Pablo solicitó ejecutar la aplicación para probarla. Se creó un entorno separado y se dejó encendido en `http://127.0.0.1:18051`, con los contenedores `busesuta-crf51-demo-frontend`, `busesuta-crf51-demo-backend` y `busesuta-crf51-demo-db`. Usa volúmenes propios de datos/fotos/dependencias; no se alteró la base interactiva. La base se preparó una sola vez al crear este entorno nuevo: no volver a ejecutar el fixture sobre ella si se quieren conservar las pruebas manuales.

Cuenta ficticia: `editor-qa@example.ec`, contraseña `Ficticia-plantillas-QA-2026`. Chrome verificó inicio de sesión mediante el formulario, navegación Operaciones → Plantillas de asientos y disponibilidad de las tres bases. Health 200. Se dejaron los diseños propios vacíos para la prueba manual de Pablo. Esto acredita arranque local, no revisión humana completada, integración ni despliegue al entorno habitual.

## Publicación autorizada y trazabilidad

Pablo solicitó crear y publicar los cinco commits, sin abrir PR. Referencia remota comprobada antes de preparar commits: misma base ca81f98. Spec inicial 10035de, aislamiento c9de2b1, backend 0f52cc9, frontend 21ef5e6 y quinto commit de evidencia. Se mantienen los resultados de las pruebas ejecutadas; desde entonces no se cambió el comportamiento del producto. La comprobación de igualdad entre HEAD y la rama remota se realiza después del push y se informa en el chat.

Los archivos de salida `.log` se añaden explícitamente como evidencia de esta tarea; la exclusión global de logs se mantiene. [Textos independientes para los tres cuadros del sistema de seguimiento](seguimiento.md).

## Aclaración de trazabilidad — 30 de noviembre de 2026

Antes de esta actualización se comprobó que la rama local y la remota coincidían en [339aaf8 — evidencia de CRF-000051](https://github.com/Pato77232/ProyectoBusesUTA/commit/339aaf86c021b2bd047bcedb08ce1120dc131819), el quinto commit publicado. Ese commit conserva las salidas de [backend](backend.log), [frontend](frontend.log), la [incidencia reproducida en develop](develop-base.log) y el [resultado del navegador](browser/resultado.json), correspondientes al trabajo ya realizado en la issue #130.

Esta aclaración es únicamente documental: no modifica código, no ejecuta nuevas pruebas ni reemplaza los resultados o incidencias anteriores. La publicación de evidencia no acredita aprobación del CCC, revisión humana, integración ni despliegue.

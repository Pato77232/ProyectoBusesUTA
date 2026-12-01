# Entradas propuestas para el software de seguimiento

Fecha: 29 de noviembre de 2026. Solicitud CRF-000051, issue #130. Autor del trabajo: Pablo con asistencia de Codex. Estos textos describen trabajo local; no acreditan aprobación del comité, revisión humana, integración ni despliegue. Los nombres de módulos siguientes son descriptivos, sin inventar identificadores del sistema externo.

## Actividades independientes

| Actividad | Descripción para registrar | Resultado |
|---|---|---|
| Análisis y especificación | Contrastar #130, reglas RN-01/RN-02/RN-12, arquitectura y código desde develop ca81f98. Registrar las decisiones de Pablo: cuatro asientos regulares, cinco al fondo y asignación solo al registrar buses nuevos. | Spec CRF-000051 y rama aislada; cambios pendientes de #123 conservados. |
| Persistencia y API de plantillas | Implementar diseños privados por cooperativa, capacidad derivada, versiones históricas y control de edición concurrente; ampliar resolución de plantillas en el alta de buses. | Crear, consultar y versionar diseños sin modificar snapshots ni UUID de buses existentes. |
| Editor visual | Implementar cuadrícula de uno/dos pisos, ventanas laterales, asientos, pasillos, huecos y servicios; mover, quitar y renumerar. Reutilizar la representación en la vista previa del alta. | Editor accesible desde Operaciones; varias plantillas guardadas y disponibles en el registro del bus. |
| Verificación | Ejecutar pruebas automatizadas con Node 24/PostgreSQL 16 efímero y flujo Chrome con identidad y foto ficticias. Revisar capturas de 360/1280 px y comprobar zoom/teclado. | Resultados y comandos en README.md; distinguir los intentos fallidos de la validación final. |

## Módulos modificados

| Área | Archivos representativos | Motivo |
|---|---|---|
| Buses y plantillas de asientos | `backend/src/modules/fleet/`, `frontend/src/fleet/`, `frontend/pages/plantillas-asientos.html` | Implementar el editor, catálogo privado y asignación durante el alta. |
| Persistencia y catálogo de migraciones | Nueva migración `1794400000000-custom-seat-layouts`, `backend/scripts/migration-catalog.js` | Instalar tablas con pertenencia, versiones y rollback protegido, sin editar migraciones anteriores. |
| Navegación y empaquetado frontend | Operaciones, registro de bus y `frontend/Dockerfile` | Permitir encontrar el editor, presentar la distribución elegida y servir página/estilos desde la imagen real. |
| Preparación de pruebas de Frecuencias/Hojas de ruta | Cinco archivos de integración existentes; solo listas TRUNCATE | Incluir las tablas nuevas en la limpieza de PostgreSQL de prueba. Ningún cambio de producto en esos módulos. |
| Aislamiento de una prueba de Fleet | `backend/tests/integration/fleet/bus-seat-immutability.test.js` | Limpiar reservas heredadas de otras suites antes de comprobar la reversión de protección de asientos; fallo también reproducido en develop intacto. No se cambian aserciones ni guards. |
| Pruebas del esquema | Pruebas del catálogo de migraciones | Exigir la entrada 41 y las dos tablas nuevas, conservando el prefijo histórico y las verificaciones de datos previos. |

## Desviación técnica propuesta para registrar

**Título:** Adaptar preparación de pruebas y empaquetado para las plantillas privadas.

**Descripción:** Aunque el módulo funcional autorizado es Buses y plantillas de asientos, la nueva persistencia agrega claves foráneas que requieren incluir `seat_layout_versions` y `seat_layouts` en las limpiezas explícitas de cinco pruebas existentes de Frecuencias/Hojas de ruta. También se amplía el catálogo de migraciones y sus expectativas exactas, y el empaquetado/navegación del frontend para distribuir y abrir la pantalla. La comparación contra develop intacto detectó además contaminación por reservas vendidas en la prueba de reversión de Fleet; se añadió `bookings` a su limpieza inicial exclusivamente en la base de pruebas. No se alteran reglas ni implementación de Frecuencias, Hojas de ruta, Reservas o Pagos. No se quitan restricciones ni aserciones funcionales para obtener pruebas verdes.

**Impacto:** Mantenimiento de infraestructura de pruebas y publicación de recursos estáticos; instalación de una migración nueva al desplegar en el futuro. CRF-000050 no se incorporó ni se duplicó. Los buses registrados conservan sus snapshots.

**Estado:** Descripción preparada para evaluación/registro por Pablo. Sin evidencia de aprobación de esta desviación por el comité. No cambiar su estado oficial desde este texto.

## Registros de pruebas

Crear registros separados y usar los resultados exactos de README.md:

1. Dominio/aplicación: geometría, quinta posición solo al fondo, numeración, claves y autorización.
2. Integración PostgreSQL/HTTP: pertenencia entre cooperativas, guardados concurrentes, versiones históricas, integridad transaccional y alta con snapshot preservado.
3. Migración: instalación, rollback vacío, rechazo de pérdida de diseños y conservación de datos previos.
4. Frontend automatizado: mover entre pisos, quitar, renumerar, preservar identidad y rechazar destinos ocupados.
5. Chrome/API real: diseño de dos pisos, cinco al fondo, guardado/recarga, conflicto recuperable, copia y alta de bus con fotografía ficticia; teclado, 360/1280 px y zoom 200 %.
6. Revisión humana: pendiente. No usar los resultados automatizados como aceptación humana.
7. Despliegue/integración: pendientes. Los contenedores temporales de QA no son un despliegue de la funcionalidad al entorno interactivo.

## Cinco commits autorizados por Pablo

1. `10035de` — `docs(flota): define la spec del editor de plantillas`.
2. `c9de2b1` — `test(flota): aísla los datos de la prueba de reversión`.
3. `0f52cc9` — `feat(flota): agrega plantillas privadas versionadas`.
4. `21ef5e6` — `feat(flota): incorpora el editor visual de plantillas`.
5. `docs(flota): registra la evidencia de CRF-000051` — este incremento documental.

Pablo autorizó expresamente estos commits y el push a la rama homónima existente. La verificación remota posterior se informa en el chat; no hay autorización para abrir PR ni evidencia de revisión humana o aprobación del comité.

## Cuadro izquierdo: actividades realizadas

Cada fila es una actividad independiente. Estado sugerido: **Completada** para estas actividades ya ejecutadas; no registrar como completadas revisión humana, integración o despliegue.

| Actividad realizada | Evidencia |
|---|---|
| Revisé el issue #130 y redacté la spec de CRF-000051, definiendo alcance, contratos y criterios. Registré las decisiones de Pablo: cuatro asientos regulares, cinco al fondo y asignación al registrar buses nuevos. | Commit 10035de; docs/specs/CRF-000051.md |
| Corregí el aislamiento de la prueba de reversión de asientos para evitar reservas heredadas de otras suites, conservando aserciones y protecciones. El fallo se reprodujo también en develop intacto. | Commit c9de2b1; docs/evidence/CRF-000051/develop-base.log |
| Implementé guardado y consulta de varias plantillas por cooperativa, versiones históricas, validación de geometría y control de concurrencia; adapté su asignación durante el alta del bus. | Commit 0f52cc9; pruebas custom-seat-layout de backend |
| Implementé el editor de uno/dos pisos para colocar, mover, quitar y renumerar asientos y servicios; añadí vista previa del alta, navegación y empaquetado. | Commit 21ef5e6; frontend/pages/plantillas-asientos.html |
| Ejecuté y documenté 2.274 unitarias y 769 integraciones backend, 495 pruebas frontend, lint, formato y flujo Chrome real con PostgreSQL aislado. Verifiqué guardado, conflicto recuperable, alta, teclado, adaptación y zoom. | docs/evidence/CRF-000051/README.md; backend.log; frontend.log; browser/resultado.json |

## Cuadro central: módulos modificados

Usar los nombres exactos de las capturas. Los registros son independientes de las actividades y de los commits.

| Módulo | Operación | Descripción |
|---|---|---|
| Buses y plantillas de asientos | Adición | Editor visual común de uno/dos pisos y persistencia de varias plantillas privadas por cooperativa, con validación, versiones y control de concurrencia. |
| Buses y plantillas de asientos | Modificación | Adaptación del catálogo, alta del bus y vista previa para elegir diseños propios; conservación de snapshots existentes. Corrección de la preparación de una prueba de reversión. |
| Frecuencias y precios por tramo | Modificación | Únicamente preparación de tres pruebas de integración: incluir seat_layout_versions y seat_layouts en TRUNCATE por las nuevas claves foráneas. Sin cambios de producto ni reglas de frecuencias/precios. |
| Hojas de ruta | Modificación | Únicamente preparación de dos pruebas de integración: incluir las tablas nuevas en TRUNCATE. Sin cambios en programación, asignaciones ni reglas de hojas de ruta. |
| Configuración de la aplicación | Modificación | Ampliación del catálogo de migraciones y sus expectativas para instalar la nueva persistencia, y del Dockerfile frontend para servir página y estilos del editor. |

Frecuencias, Hojas de ruta y Configuración aparecen como no autorizados en las capturas; preparar las desviaciones siguientes para su decisión en el sistema externo. No registrar Reservas y pasajeros por el solo hecho de limpiar bookings en una prueba de Fleet: no se cambiaron archivos ni comportamiento del módulo de Reservas. Tampoco hay cambios en Autenticación, Cooperativas, Búsqueda, Pagos, Boletos o Notificaciones.

## Cuadro derecho: desviaciones de alcance

Textos separados, uno por módulo adicional marcado no autorizado. Estado de decisión del CCC: pendiente; estos textos no atribuyen aprobación.

### Frecuencias y precios por tramo

Se modificó únicamente la preparación de tres pruebas de integración de Frecuencias para incluir las tablas seat_layout_versions y seat_layouts en su limpieza explícita. La nueva persistencia de plantillas incorpora claves foráneas y PostgreSQL rechazaba el TRUNCATE anterior. No se alteraron reglas, endpoints, precios ni aserciones funcionales de Frecuencias. Cambio necesario para mantener el aislamiento y ejecutar la regresión completa de CRF-000051. Evidencia: commit 0f52cc9 y backend.log. Desviación presentada para evaluación del CCC; sin aprobación registrada.

### Hojas de ruta

Se modificó únicamente la preparación de dos pruebas de integración de Hojas de ruta para limpiar también seat_layout_versions y seat_layouts, debido a las claves foráneas del nuevo catálogo de plantillas. No se modificaron programación, asignaciones, reservas por viaje ni reglas de negocio, y se conservaron las aserciones. Cambio necesario para ejecutar las pruebas con el esquema actualizado. Evidencia: commit 0f52cc9 y backend.log. Desviación presentada para evaluación del CCC; sin aprobación registrada.

### Configuración de la aplicación

Se amplió el catálogo de migraciones y sus verificaciones para reconocer la migración 1794400000000-custom-seat-layouts y las dos tablas nuevas. También se actualizó el Dockerfile frontend para incluir la página y los estilos del editor en la imagen real. Estas adaptaciones permiten instalar y servir CRF-000051. No se cambiaron secretos, archivos .env, versiones de dependencias ni la base interactiva. Evidencia: commits 0f52cc9 y 21ef5e6 y reproducción de navegador. Desviación presentada para evaluación del CCC; sin aprobación registrada.

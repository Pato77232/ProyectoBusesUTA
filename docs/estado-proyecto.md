# Estado compartido del proyecto

## CRF-000071 — implementación local, 4 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Oficinista con acceso de solo consulta a las hojas de ruta](specs/CRF-000071.md) | Asignado por el CCC en el expediente | En `feature/CRF-000071-hojas-de-ruta-oficinista`, desde `develop` `78bb4ad`. Autorización de David comunicada por el solicitante; debe constar en el expediente. Las escrituras de `/api/v1/route-sheets` pasan a ser solo de COOPERATIVE_ADMIN. El listado oculta la creación al oficinista y el editor queda en solo lectura, con un aviso y el calendario sin selectores. Se reescriben con la nueva regla 4 pruebas de integración y 1 de frontend de CRF-000044. Backend: lint y 2688/2688 unitarias. Integración de hojas de ruta: 179/191; 12 fallos iguales a `develop`, ninguno nuevo. Se corrigió el `TRUNCATE` de `route-sheet-routes` con `CASCADE` y sus 7 pruebas pasan (detalle en la spec §13). Frontend: lint y 704/704 (tras la excepción de regla). Excepción del CCC (4 de diciembre): se retira la unicidad por fila del ciclo; se conservan un bus por día y la cobertura. Backend unitarias 2688/2688 tras la excepción; integración de rotación sin fallos nuevos. Prueba en la app local: el intercambio de la unidad 108 en Ambato → Quito 06:00 (2026-12-11) se guarda, versión 0 → 1, y persiste tras recargar. | Commits hasta `ce3e268` en la rama, sin push; cambios de la excepción sin commit. Pruebas de navegador aprobadas con Chrome. Pendiente: revisión humana, PR hacia `develop` y pruebas de la pareja. |
## CRF-000072 — mejoras visuales locales, 4 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Identidad institucional y mejoras visuales](specs/CRF-000072.md) | Pablo, solicitante; implementación asistida por Codex | En `feature/CRF-000072-mejora-frontend`, base `0122ce7`. Tema para personal y compra, navegación móvil y estilos compartidos en 39 entradas. Frontend 703/703; backend unitarias 2692/2692; lints aprobados. Integración 884/951, con 67 casos también fallidos en la base. Chrome con datos simulados a 360/1280 y verificación representativa al 200 %. | [Evidencia y límites](evidence/CRF-000072/README.md). Pendientes reproducción humana con datos de prueba y revisión. Commits autorizados por Pablo: backend `daa608a`, frontend `7af00e4` y documentación en el tercer commit de la rama. Publicación autorizada; revisión e integración pendientes. |

## CRF-000070 — documentación local, 4 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Citación y mejora del README](specs/CRF-000070.md), issue #208 | Pablo | En `feature/CRF-000070-citacion-y-mejora-readme`, base `78bb4ad`. README renovado con captura aportada por Pablo; autoría confirmada por él y CITATION.cff validado con esquema 1.2.0. CONTRIBUTING y guías relacionadas distinguen el primer mes y el proceso actual CRF/Issues. Enlaces locales, scripts e insignias comprobados. Solo documentación y metadatos; versión del software sin cambios. | Commits locales autorizados por Pablo: citación `b454017`, README `a8587b1`, proceso `1db7ddc` y trazabilidad en el cuarto commit. Sin push; revisión humana e integración pendientes. [Evidencia](evidence/CRF-000070/README.md). |

## CRF-000030 / C-30 — implementación local, 4 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Módulo y usuario chofer](specs/CRF-000030.md), T1a–T7 (issue #152) | Edwin | En `feature/CRF-000030-modulo-usuario-chofer`. T1a–T7 con commit (T6 `a4f58a6`, T5 `2050d62`, T7 `24b66cb`), sin push: venta a bordo sin datos del pasajero (vende mientras el viaje está en curso, decisión de Edwin), hoja de pasajeros con «No abordó» al finalizar y reporte imprimible del viaje (contenido aprobado por Edwin). Backend unitarias 2670/2670; integración propia del chofer 12/12 con el servidor real; frontend 694/694; lints limpios. Integración completa en base aislada: 64 fallos de 940, los mismos de T4 (H2, H3, H6), ninguno de CRF-000030. | Edwin: push y PR; registrar D1 en el expediente para David; avisar a Shirley de H5 y H6. Textos del expediente en [textos-expediente.md](evidence/CRF-000030/textos-expediente.md). [Evidencia](evidence/CRF-000030/). |

## CRF-000065 / C-31 — commits locales, 3 de diciembre de 2026

Actualización para PR #204: conflictos con develop fc26dd7 resueltos preservando C-05. Migraciones de publicidad renombradas a 179459/179460/179461, contenido intacto. Lint backend/frontend, 2624 unitarias, 675 frontend y 35 integraciones dirigidas aprobados. Revisión humana pendiente; no se declara integración global aprobada.

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Publicidad pagada de rutas destacadas](specs/CRF-000065.md) | Pablo | CRF aprobada por el CCC según Pablo. Gestión local de acuerdos y cupos, selección de viajes publicados con provincia/cantón, ruta completa, vencimiento y búsqueda patrocinada. Backend: lint, 2586 unitarias y 27 integraciones dirigidas aprobadas; Pagos 4/4 tras ajustar limpieza. Frontend: lint y 643/643. Demo real observada. Cuatro commits locales autorizados por Pablo; sin push. | Revisión humana pendiente. La base reproduce 60 fallos globales; no se declara suite completa aprobada. Revisión humana y conciliación con develop 96b4afc pendientes; PR #193/#195 ya integradas. [Evidencia y límites](evidence/CRF-000065/README.md). |

## CRF-000043 / C-05 — implementación del 3 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Una frecuencia por bus y día](specs/CRF-000043.md), issue #127 | Shirley, asignada por el CCC | Rama `feature/CRF-000043-una-frecuencia-por-bus-dia` desde `develop` `96b4afc`. Regla de dominio `assert-one-frequency-per-bus-day` en el calendario diario (409 `ROUTE_BUS_DAY_CONFLICT` con fecha y horas); salida nocturna por fecha de salida; respaldo diferido en la base (migración `1794580000000-route-rotation-bus-day`, reversible); el intercambio de celdas revalida la regla y explica qué cambió. Separación confirmada por David: la regla rige el calendario en generación, ajustes, intercambios, guardado y confirmación; la programación manual anterior conserva RN-30 y el calendario no puede pasar a ella (`ROUTE_ROTATION_MODE_REQUIRED`, disparador `route_rotation_calendar_kept`). Unitarias 2.616/2.616, integración C-05 7/7, frontend 675/675, lint y formato OK; verificación en Chrome. Integración de hojas de ruta: 19 fallos previos idénticos a `develop` (4 suites con `runMigration('down')`). | Pendiente: PR hacia `develop`, pruebas de Leslie y revisión. [Evidencia](evidence/CRF-000043/README.md). |

## CRF-000069 — implementación del 3 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Validar el QR del boleto al abordar](specs/CRF-000069.md), issue #198 | Shirley, asignada por el CCC | Rama `feature/CRF-000069-validar-qr-abordaje` desde `develop` `1d2f3d9`. C1: `AGENTS.md` autoriza la validación de abordaje del personal de cooperativa. Migración `1794570000000-ticket-boardings` (reversible). `POST /api/v1/tickets/boardings` para CLERK y COOPERATIVE_ADMIN con CSRF; marca atómica (C2). Reservas expone `findSoldForBoarding` (solo lectura; desviación a registrar). Pantalla `pages/validar-abordaje.html` con cámara (`BarcodeDetector`) y código escrito. Unitarias 2.596/2.596, integración de boletos 20/20 (C2: 4 simultáneas, 1 aprobada), frontend 649/649, Chrome 13/13 incluido el QR de Google Wallet. Cámara de un Android real: escaneo confirmado y segundo escaneo rechazado (`docs/evidence/CRF-000069`). Ronda 2 (correcciones del CCC): tras CRF-000025 la pantalla no tenía enlace; ahora está en el menú del oficinista y del administrador y en el panel de operaciones; frontend 663/663 y verificación en Chrome. | Pendiente: pruebas de Leslie de la ronda 2 y revisión del PR hacia `develop`. |

## CRF-000033 / W-01 — implementación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Agregar el boleto a Google Wallet](specs/CRF-000033.md), issue #155 | Shirley, asignada en el expediente | Rama `feature/CRF-000033-google-wallet` desde `develop` `1d2f3d9`; completa BOLETOS-03 (ya en `develop`). Decisión C1: cuenta de emisor del equipo y nombre del pasajero (opción a). El pase lleva `passengerNames` solo de su pasajero y `passengerType: SINGLE_PASSENGER` (requisito de Google comprobado en el validador de la consola); nunca la cédula. Configuración real en Google: proyecto `transviaje-wallet`, Issuer ID `3388000000023257382`, clase `transviaje_bus` creada desde la consola, cuenta de servicio con rol Desarrollador; clave fuera del repositorio (`docs/procedimientos/google-wallet-cuenta-emisor.md`). Backend: unitarias 2.579/2.579, integración de boletos y Wallet 13/13; la suite completa de integración da 865/888 con las mismas 23 fallas que `develop` `1d2f3d9` sin cambios (hojas de ruta y flota), ninguna de este CRF. Verificación real con API, PostgreSQL y Chrome 11/11 (con y sin Wallet, dueño, ajeno, QR, sin cédula). Google aceptó el enlace firmado y el pase se guardó desde el botón de «Mis boletos» y se vio en un Android (modo demo) con el mismo código del boleto. | Pendiente: PR hacia `develop`, pruebas de Leslie y revisión. Escanear el QR al abordar corresponde al rol Chofer/Controlador, fuera de esta fase. |

## CRF-000066 / A-01 — primera ejecución del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Actualizar el logo de una cooperativa](specs/CRF-000066.md), issue #156 | Shirley, asignada en el expediente | Implementación en `feature/CRF-000066-actualizar-logo`, desde `develop` `aba7d79`. Migración `1794560000000-cooperative-previous-logos` (reversible; no toca el logo vigente); reemplazar el logo conserva el anterior en una transacción; `GET /me/logo/previous` y `POST /me/logo/restore` (solo administrador de la cooperativa de la sesión, CSRF) intercambian vigente y anterior. Perfil con vista del logo anterior y restitución con confirmación. Procedimiento estándar en `docs/procedimientos/actualizar-logo-cooperativa.md` (C2). Desviación: el logo de la búsqueda pasa a `no-cache` para reflejar el cambio al instante. Backend: lint, formato de los archivos cambiados, unitarias 2.576/2.576 e integración de logos, perfil, cooperativas y catálogo 87/87 en PostgreSQL aislado. Frontend: lint y 644/644. Verificación real con API, PostgreSQL y Chrome: 13/13 (reemplazo, panel, búsqueda, restitución, confirmación, 360 px). | Pendiente: C1 (el CCC revisa la autorización registrada como actividad), decisión de la desviación, PR hacia `develop`, pruebas de Leslie y revisión. |

## CRF-000025 / C-25 — implementación local, 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| Organización del contenido, la interfaz y la experiencia de usuario (issue #147) | Edwin | En `feature/CRF-000025-organizacion-contenidos-interfaz`, desde `develop` a4ce8d6; sin commit. Menú compartido por rol (`frontend/src/shell/role-nav.js`) en 21 páginas internas, Administración General agrupada en Cooperativas, Usuarios y Catálogos, «Horarios de frecuencias» y «Mis boletos» a un clic desde su panel; la imagen sirve `perfil-cooperativa.html`. Frontend 645/645 y lint limpio; prueba de humo por rol en navegador aprobada a 1280 y 375 px. Sin cambios en backend. Corrección de la ronda 1 (David, 02/12/2026): la imagen publica `cooperative-branding.css` y `place-combobox.css`; 50/50 recursos responden 200 en la imagen reconstruida (antes 2 con 404) y la prueba por rol se repitió aprobada. | PR #193 abierto; registrar la corrección, volver a enviar a pruebas y nueva revisión. [Evidencia](evidence/CRF-000025/). |

## CRF-000024 / C-24 — verificación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| Verificación de la venta de boletos para la demostración, issue #146 | Edwin, asignada por David | Verificada localmente en `feature/CRF-000024-verificar-boletos-demostracion`, desde `develop` `08bbd46`; sin push | Los cuatro criterios se cumplen con `npm run test:sale-demo` (pila completa, navegador real): venta hasta el boleto QR, compra con sesión (401 sin ella), menor solo con responsable adulto y comprobante con revisión o motivo obligatorios. Corrección D1 de `frontend/package.json` en `9e8f1f0`. Frontend 625/625; backend 2.534 unitarias e integración 817/877 por fallos previos de otros módulos (H2–H4). [Evidencia y guion](evidence/CRF-000024/README.md). Pendiente: revisión humana, desviación de D1 para David, commits restantes y push. |

## CRF-000044 / C-06 — implementación local, 3 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Permisos de la hoja de ruta por rol](specs/CRF-000044.md), issue #128 | Pablo, reasignación registrada en el ticket | Implementación local en `feature/CRF-000044-permisos-hoja-ruta`, desde `origin/develop` `bf8f2e6`. Administrador y oficinista consultan/ajustan borradores y confirman publicación propia; el editor muestra `publishedBy` y `publishedAt` ya persistidos. Consulta auxiliar de grupos permitida al oficinista; gestión de grupos, renovación y sustitución excepcional conservan permisos administrativos. Backend unitarias 2579/2579; aceptación PostgreSQL CRF-44 7/7 y regresión seleccionada 153/153; frontend 644/644; Chrome con API simulada: roles, 360/1280, Tab y texto al 200 %. | Cinco commits y push a la rama del mismo nombre autorizados por Pablo el 3 de diciembre; corte documental de entrega, referencia remota a comprobar en Git. Revisión humana e integración pendientes. Integración global: 838 aprobadas / 56 fallidas; base bf8f2e6: 829 aprobadas / 60 fallidas, sin nombres de fallo nuevos. Detalle en el [reporte](evidence/CRF-000044/README.md); no se declara CI verde. |

## CRF-000064 / C-29 — implementación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Detalle desplegable del bus en los resultados](specs/CRF-000064.md), issue #151 | Shirley, asignada en el expediente | Implementación en `feature/CRF-000064-detalle-bus-resultados`, sobre `feature/CRF-000062-identidad-cooperativa-resultados` (`b4e2925`). Ruta pública `GET /api/v1/trips/:tripId/bus?fromPosition&toPosition` (unidad, carrocería, chasis, color, capacidad y distribución; sin placa, VIN ni identificadores) que revalida el viaje vendible; Fleet expone `publicBusQueries`. En cada resultado y próxima salida, botón «Mostrar más» con `aria-expanded`/`aria-controls` que consulta el detalle una vez, lo despliega y lo contrae; si falla avisa y reintenta. Sin migraciones ni dependencias. Backend: lint, formato de los archivos cambiados, unitarias 2.538/2.538 e integración de búsqueda 9/9 en PostgreSQL aislado. Frontend: lint y 611/611. Verificación real con API, PostgreSQL y Chrome: 14/14 (desplegar, contraer, teclado, error y reintento, próximas salidas, 360 px). | Pendiente: fusionar CRF-000062 (PR #188) antes que este PR; pruebas de Leslie y revisión. |

## CRF-000062 / C-27 — implementación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Identidad de la cooperativa en los resultados de búsqueda](specs/CRF-000062.md), issue #149 | Shirley, asignada en el expediente | Implementación en `feature/CRF-000062-identidad-cooperativa-resultados`, sobre `feature/CRF-000060-perfil-identidad-visual` (`cb1ce13`) porque el logo viene de C-14. `GET /api/v1/trips` y `/upcoming` devuelven `image` (foto principal del bus, si no logo, si no `null`) sin exponer el bus; rutas públicas `/api/v1/trips/:tripId/bus-photo` y `/cooperative-logo` que revalidan el viaje vendible. Si Fleet falla, la búsqueda sigue. Tarjetas con imagen, texto alternativo, nombre e iniciales de respaldo. Sin migraciones ni dependencias. Backend: lint, formato de los archivos cambiados, unitarias 2.529/2.529 e integración de búsqueda e identidad 16/16 en PostgreSQL aislado. Frontend: lint y 607/607. Verificación real con API, PostgreSQL y Chrome: 8/8 (foto, logo, iniciales, imagen rota, próximas salidas, 360 px). | Pendiente: fusionar CRF-000060 antes que este PR; pruebas de Leslie y revisión. CRF-000063 también cambia la tarjeta de `search-page.js`: al integrar uno, actualizar el otro conservando ambas partes. |

## CRF-000023 / C-23 — implementación local, 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Autocompletar los datos del pasajero](specs/CRF-000023.md) | Edwin | En `feature/CRF-000023-autocompletar-datos-pasajero`, adelantada a `develop` 08bbd46; sin commit. Perfil del cliente en dos pasos (cédula, nombre y fecha de nacimiento al registrarse, 18 años o más; facturación opcional después), migración `1794520000000-customer-profiles`, `GET`/`PUT /api/v1/auth/profile`, Mi perfil, perfil obligatorio al iniciar sesión para cuentas anteriores y «Usar mis datos» en cada asiento. Backend: unitarias 2.554/2.554 e integración sin fallos nuevos frente a develop; frontend 635/635; lint limpio; recorrido en navegador aprobado a 1280 y 375 px. Corrige además el `frontend/package.json` inválido de develop. | Desviación (Autenticación y migración) autorizada; registrar actividades y desviación en el expediente, commit y PR hacia `develop`. [Evidencia](evidence/CRF-000023/). |

## CRF-000063 / C-28 — implementación local, 1 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Jerarquía visual de resultados de búsqueda](specs/CRF-000063.md), issue #150 | Shirley, asignada por el CCC | Implementación local en feature/CRF-000063-jerarquia-resultados, creada desde develop 301e63e. Frontend 581/581; ESLint del código de búsqueda aprobado; Prettier aprobado para los archivos JavaScript; smoke real en Chrome a 1280 y 360 px, teclado/foco, enlaces, próximas salidas y texto al 200% aprobados; sin desbordamiento. | Revisión humana pendiente; luego Shirley abre PR hacia develop. No se hizo commit, push ni integración. Prettier no pudo analizar app.css completo por una regla sin cerrar preexistente en la base, .seat-batch-toolbar [data-tone="error"]; se conserva fuera del alcance. Asistencia de Codex. **2 de diciembre de 2026:** PR #175 en pruebas. Se integró `origin/develop` (con CRF-000058, CRF-000059 pendiente y CRF-000067) y se resolvieron conflictos: `search-smoke.cjs` conserva el recorrido desde el buscador del inicio con 5 pasajeros (058) y las verificaciones de próximas salidas y jerarquía (063), formateado con la configuración Prettier de develop; este archivo conserva ambas secciones. Resultado: lint frontend aprobado, frontend 597/597 y smoke real en Chrome 1280/360 px aprobado. |
## CRF-000061 / C-21 — implementación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Selectores con búsqueda en el buscador público](specs/CRF-000061.md), issue #143 | Shirley, asignada en el expediente | Implementación en `feature/CRF-000061-selectores-busqueda`, desde `develop` `fb26311`, que ya contiene C-10 (`fb26311`) y C-17 (`603f423`); el cierre exitoso en el expediente lo confirma el CCC (condición C1). Combobox accesible con el catálogo `GET /api/v1/places` en el inicio y en `buscar-viajes.html`, validación de lugar del catálogo y de origen distinto del destino, intercambio y degradación a texto libre si el catálogo no carga. Solo frontend, sin cambios de API. Frontend: lint y 600/600 (6 nuevas). Verificación real con API, PostgreSQL (catálogo real) y Chrome: 14/14. | Pendiente: PR hacia `develop`, pruebas de Leslie y revisión. CRF-000063 cambia la presentación de resultados en archivos distintos; revisar conflictos al integrar. |
## CRF-000060 / C-14 — implementación del 2 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Perfil e identidad visual de la cooperativa](specs/CRF-000060.md), issue #136 | Shirley, asignada en el expediente | Implementación en `feature/CRF-000060-perfil-identidad-visual`, desde `develop` `fb26311`. Migración `1794460000000-cooperative-profile` (descripción, colores y tabla `cooperative_logos`, reversible); rutas `/api/v1/cooperatives/me` (GET personal; PATCH y PUT logo solo administrador, con CSRF); pantalla `perfil-cooperativa.html` y marca del personal en operaciones y comprobantes. Backend: lint y formato aprobados, unitarias 2.515/2.515, integración de perfil, Cooperativas, CSV, catálogo de migraciones, búsqueda y Auth 99/99 en PostgreSQL aislado. Frontend: lint y 603/603. Verificación real con API, PostgreSQL y Chrome: 13/13 (edición, validación, logo, marca para administrador y oficinista, 360 px sin desbordamiento). | Pendiente: PR hacia `develop`, pruebas de Leslie y revisión. CRF-000059 modifica también Cooperativas y el catálogo de migraciones: al integrar uno de los dos, actualizar el otro con `develop`. |

## CRF-000058 / C-10 — implementación del 1 de diciembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Buscador de viajes en la página de inicio](specs/CRF-000058.md), issue #132 | Shirley, asignada en el expediente | Implementación local en `feature/CRF-000058-buscador-inicio`, desde `develop` `33faacf0`. Frontend: 581/581 pruebas, lint y Chrome escritorio/móvil aprobados. Backend: pruebas dirigidas 24/24, integración HTTP/PostgreSQL de búsqueda 8/8, lint y formato aprobados. La suite unitaria completa conserva 3 fallos en dos suites previas; la integración completa se detuvo con fallos ajenos por fixtures/migraciones desactualizados. [Evidencia y límites](evidence/CRF-000058/README.md). Sin migraciones ni dependencias. Pendientes: revisión humana, push/PR hacia `develop`, y resolver o volver a ejecutar la suite de integración tras actualizar sus fixtures de `bus_group_id`. **2 de diciembre de 2026:** revisión «Conforme» de Leslie y desviación de Reservas autorizada por David. Se fusionó `origin/develop` en la rama para resolver conflictos en `trip-queries.test.js` (mismo `bus_group_id`, se adopta el orden de develop) y en este archivo (se conservan ambas secciones). Tras la fusión: lint backend/frontend aprobados; unitarias 2.486/2.488 y frontend 593/593; integración de hojas de ruta y reservas 367/370. Los fallos restantes (`migration-catalog`, `daily-rotation`, `commercial-totals-migration` y formato de dos archivos) se reproducen en `develop` sin este cambio. |

## CRF-000041 — implementación solicitada por David, 1 de diciembre de 2026

David asume el desarrollo y confirma el calendario diario básico: B >= F + 2,
B días, F frecuencias registradas y B - F descansos. Incluye todos los recursos
activos del grupo, edición del borrador, persistencia y confirmación comercial.
Autoriza completar los horarios faltantes en Frecuencias. El calendario consta
en `101707f`, rama `feature/CRF-000041-cobertura-hoja-ruta`; las correcciones de
regresión posteriores permanecen locales, sin nuevo commit, push o merge
ejecutados por Codex. Registro del expediente y revisión humana independiente
pendientes. No se verificó una nueva integración o despliegue.

Regresión final superada: `npm test` con código 0, 2.421/2.421 unitarias y
827/827 integraciones; frontend 586/586; lint backend/frontend y formato backend
aprobados. Se corrigieron fixtures y contratos de prueba, preparación de
reversiones, comparación binaria y comprobación del reloj, conservando las
validaciones de integridad. La verificación específica y Chrome del incremento
anterior permanecen documentados.
[Evidencia y límites](evidence/CRF-000041/README.md).
[Campos para actualizar el expediente](evidence/CRF-000041/campos-ccc.md).

## CRF-000051 / C-08 — preparación del 29 de noviembre de 2026

| Tarea | Responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|---|
| [Editor visual de plantillas](specs/CRF-000051.md), issue #130 | Pablo, asignado en GitHub | Implementación local verificada; revisión humana pendiente | Worktree independiente en `feature/CRF-000051-editor-plantillas` desde `origin/develop` `ca81f98`. Pablo confirmó cuatro asientos regulares y cinco al fondo, y asignación solo durante el alta. Backend: 2.274 unitarias y 769 integraciones; frontend: 495 pruebas; lint/formato y Chrome aprobados. [Evidencia y límites](evidence/CRF-000051/README.md). Cambios locales de #123 conservados en el checkout anterior. Cinco commits y push autorizados por Pablo; spec 10035de, aislamiento c9de2b1, backend 0f52cc9 y editor 21ef5e6; evidencia en el quinto commit documental. Revisión humana, PR, integración y despliegue pendientes. |

## Edwin — A-05 · CRF-000049, sustitución del bus averiado (hotfix), 1 de diciembre de 2026

| Spec / responsable | Estado y evidencia | Próximo paso |
| --- | --- | --- |
| [CRF-000049](specs/CRF-000049.md) / Edwin (reasignada por David desde Leslie) | Rama `hotfix/CRF-000049-sustituir-bus-averiado` desde `main` `12b5f05`. D1–D4 aprobadas por Edwin. `POST /api/v1/route-sheets/:id/bus-replacements`, migración `1794500000000-route-sheet-bus-replacements` y formulario en la hoja publicada. Backend: lint y formato sin errores; 2.251 unitarias y 756 de integración. Frontend: 484 pruebas. Prueba de humo con Docker y Edge correcta; evidencia en `docs/evidence/CRF-000049/`. Ronda 1: commits `d69d937`, `edd3b55` y `b8925e1`, PR #176 a `main`, pruebas de Shirley superadas. Revisión 1 de David: requiere correcciones. **Ronda 2 (02/12/2026, spec §10):** evidencia «antes» en `main` v0.2.1 (409 `ROUTE_PROGRAMMING_NOT_EDITABLE`, sin sustitución); criterio 1 aclarado para v0.2.1; pruebas nuevas de concurrencia con la reserva y de rollback; nombre único `createBookingOccupancyQueries.lockActiveSeatIds` y comparación del protocolo de bloqueo. Backend: lint y formato sin errores, 2.251 unitarias y 757 de 758 de integración (la falla es el fallo previo de `main` que depende del orden, reproducido). Frontend: 484. | Pruebas de la ronda 2 y nueva revisión del CCC. Después, fusión del PR #176, tag `v0.2.3` movido al commit de fusión (requiere autorización expresa) e integración de `main` en `develop`. |

## Shirley — CRF-000067, exportación CSV de cooperativas — 1 de diciembre de 2026

**Correcciones de la ronda 2 — 1 de diciembre de 2026:** el serializador usa `;` para Excel con configuración regional de Ecuador y marca RUC/teléfono como texto para conservar los ceros iniciales. Se mantienen el escape de comillas/saltos de línea y la neutralización de fórmulas. Las expectativas de pruebas específicas se actualizaron. Verificación local del 2 de diciembre: lint y formato aprobados, backend unitario 2.408/2.408, integración Cooperativas/CSV 31/31 y apertura con doble clic en Excel (separador `;`) en seis columnas con ceros iniciales conservados; el apóstrofo de RUC/teléfono queda visible. Sin commit ni push; pendiente nueva ronda de pruebas en el expediente.

**Actualización después de la revisión de David — 1 de diciembre de 2026:** se trajo el commit remoto `64652e8` mediante avance rápido. La protección de fórmulas del CSV quedó en el commit local `261c307` (`fix(cooperativas): neutraliza fórmulas al exportar CSV`); todavía no está publicado en GitHub. El serializador antepone un apóstrofo cuando una celda comienza con `=`, `+`, `-` o `@`, incluso después de espacios o controles. No se cambió el contrato de acceso ni el esquema.

Backend: 2.408/2.408 pruebas unitarias; CSV específico: 3/3 unitarias y 6/6 integraciones. Frontend: 579/579; lint y formato backend, lint frontend y `git diff --check` aprobados. La suite completa de integración backend obtuvo 816/822: fallaron seis pruebas en cinco suites de Usuarios, Flota y Reservas (cuatro fallos al revertir migraciones y dos timeouts de 20 s). No se modificaron esas pruebas ni migraciones; no se ha comprobado si fallan en la base de desarrollo. El fallo previo en `pg-booking.repository.test.js` no apareció en esta ejecución, pero la regresión global sigue sin aprobarse.

La comprobación de apertura en Excel sigue pendiente; las pruebas verifican la respuesta CSV y sus bytes, no el comportamiento visual de la hoja de cálculo. La PR #173 no recibió estos cambios porque no se hizo push; quedan pendientes la publicación, la verificación independiente y la revisión humana.

A-03 aprobada en el portal e identificada en GitHub Issue #158. La implementación
está en la rama feature/CRF-000067-exportar-cooperativas-csv, basada ahora en
origin/develop 301e63e. La copia anterior basada en 5bb7777 se conserva como
feature/CRF-000067-exportar-cooperativas-csv-base-5bb7777.
GET /api/v1/cooperatives/export.csv devuelve los seis campos
aprobados en orden por nombre e ID, como CSV UTF-8 con BOM y escape de celdas;
solo una sesión SYSTEM_ADMIN puede acceder. La pantalla de Cooperativas ofrece
el enlace únicamente a SYSTEM_ADMIN. No hay migraciones ni cambios de datos.

Commits de implementación y pruebas sobre la base actual: 70bd1e4 y 379f29a.

Verificación previa al traslado desde la base 162c80b: backend 2.191/2.191
unitarias, Cooperativas 19/19 integraciones, frontend 384/384; lint backend y
frontend, formato backend y git diff --check aprobados. La suite backend
completa de integración registró 736/738: fallaron dos pruebas ajenas al cambio
al revertir migraciones, en commercial-purchase.test.js y
bus-seat-immutability.test.js. Tras reaplicar sobre 5bb7777: pruebas unitarias
CSV 7/7, integración CSV 5/5 en PostgreSQL efímero y pruebas de administración
frontend 9/9 aprobadas. Tras actualizar a develop 301e63e: unitarias CSV 7/7,
integración CSV 5/5, administración frontend 10/10, lint backend/frontend y
formato backend aprobados. No se repitieron las suites completas. No se tocaron
las pruebas ni migraciones que fallaron. Revisión visual manual en QA e inspección
independiente de Pablo pendientes. Sin push, PR, merge, despliegue, revisión
humana o integración; asistencia de Codex en código, pruebas y documentación.

## OPS-WEB-01 — acceso a operaciones de cooperativa, 4 de noviembre de 2026

En `feature/AUTH-WEB-01-cierre-sesion-cambio-cuenta`, sobre commit
`1f15756`, el solicitante eligió agregar un menú para el rol
`COOPERATIVE_ADMIN`. Login ahora enlaza a `/pages/operaciones-cooperativa.html`;
la página valida `/api/v1/auth/me` antes de mostrar enlaces a registrar bus,
frecuencias, hojas de ruta y crear oficinistas. Se explicita que Flota aún
requiere un grupo y no hay pantalla para crearlo. La página y su módulo se
incluyen en la imagen Nginx. No hubo cambios backend ni dependencias.

Pruebas: frontend 366/366, lint, Prettier, build Docker y recorrido
`test:admin` con Chrome y stack aislado aprobados. El smoke confirmó enlaces
HTTP 200, rol denegado y reflujo a 360 px. El entorno de QA se retiró; el
entorno temporal que el usuario ya tenía activo no se detuvo. La evidencia y
los límites constan en [OPS-WEB-01](specs/OPS-WEB-01.md). Pendientes: revisión
humana e integración. Sin commit, push o merge.

## AUTH-WEB-01 — ampliación de cierre y cambio de cuenta, 4 de noviembre de 2026

El solicitante autorizó implementar en su rama feature administrada por él.
Login muestra «Cerrar sesión y usar otra cuenta» para sesión confirmada. Reutiliza
logout/CSRF existentes y solo muestra el formulario tras GET me = 401. Borra
correo/contraseña y enlace anterior, bloquea doble clic y recupera resultados
inciertos mediante lectura sin repetir POST ni redirigir a la cuenta anterior.
Backend, migraciones y dependencias intactos. DESIGN.md aplicado con estilo/foco local.

Frontend lint, formato propio y 361/361 pruebas aprobadas (nueve nuevas).
Chrome con frontend/proxy/backend/PostgreSQL efímeros reales aprobó administrador
a cliente, teclado/foco, móvil/escritorio, reflujo CSS 200 %, respuesta perdida y
doble clic. [Spec §21](specs/AUTH-WEB-01.md),
[evidencia y límites](evidence/AUTH-WEB-01/cambio-cuenta/README.md).
Backend lint/formato aprobados, 2037/2037 unitarias y 692/693 integraciones:
único fallo por timeout de fotografías Fleet, repetido aisladamente (17/18), sin
modificar esa prueba ni su límite. Regresión global fallida; detalle en spec.
Entornos web y PostgreSQL temporales retirados. No se ejecutaron comandos de Git; rama/remoto
sin nueva verificación. Revisión humana e integración pendientes, sin reabrir
por inferencia el cierre del alcance original. Asistencia de Codex.

## Edwin — catálogo de migraciones tras BOOK-11 (INTEG-02), 5 de noviembre de 2026

| Spec / responsable | Estado y evidencia | Próximo paso |
| --- | --- | --- |
| [INTEG-02](specs/INTEG-02.md) / Edwin | `develop` `22a77c0` rechaza su catálogo: las migraciones de invitado quedaron en mitad de la lista y con marcas repetidas. Rama `feature/INTEG-02-catalogo-migraciones`: se renumeran a `1794350000000` y `1794360000000` sin cambiar su SQL. | Integrar antes de CORREO-02 y del release; recrear bases locales que ya aplicaron los nombres anteriores. |

## Conciliación de PR #106

Rama actualizada con develop `a7a4a9a`, conflictos resueltos y migraciones
propias renumeradas a 179432/179433 sin alterar SQL. Node 24.22.2:
2168 unitarias backend y 370 frontend aprobadas; lint/formato aprobados.
Integración PostgreSQL y revisión humana pendientes. Véase la
[evidencia final](evidence/BOOK-08/2026-11-04-revision-pr106.md).
La sección anterior de revisión se conserva como fotografía previa.

## Revisión actual de BOOK-08 / PR #106 — 4 de noviembre de 2026

B/C y pantalla D publicados en `9ea3cdb`; PR #106 abierta, sin integrar.
Correcciones locales de respuestas tardías, cambio de sesión con guardado
incierto y publicación del resultado del comprador tras verificar identidad.
Frontend 336/336, backend 2049/2049 unitarias, lint de ambos y formato backend
aprobados con Node 26.4.0 (requiere repetición en Node 24). Sin PostgreSQL/Docker
para repetir integración. Conflictos con develop `a7a4a9a` y conciliación del
catálogo pendientes. [Evidencia y límites](evidence/BOOK-08/2026-11-04-revision-pr106.md).
Sin commits/publicación nuevos ni revisión humana; las filas anteriores son
históricas cuando contradicen esta comprobación remota.

## Edwin — boletos con QR (BOLETOS-01), 4 de noviembre de 2026

| Spec / responsable | Estado y evidencia | Próximo paso |
| --- | --- | --- |
| [BOLETOS-01](specs/BOLETOS-01.md) / Edwin | Rama `feature/BOLETOS-01-emision-qr` desde `origin/develop` `3695655`. Spec en borrador con las decisiones de Edwin. T1 en `edd96d6`: `findSoldForOwner` en la lectura de BOOK-09, con el tramo congelado; `findSoldForTicket` no cambia. T2 en `91f4962`: módulo `tickets`, migración `1794310000000-create-tickets` y emisión idempotente por propietario. T3 en `172f005`: `GET /api/v1/tickets/bookings/:bookingId` para el CUSTOMER propietario, QR SVG con `qrcode` 1.5.4 y composición en `server.js`. T4 local: `pages/boletos.html` imprimible y enlace desde Reservas; recorrido real y QR decodificado con lector independiente. Sin push ni PR. | Revisión visual en escritorio, móvil e impresión; avisar a Leslie; abrir PR hacia `develop`. |
## David — INFRA-05, sección 4 del recorrido, 4 de noviembre de 2026

El solicitante autoriza diagnóstico y solicita commit/texto de PR.
[INFRA-05](specs/INFRA-05.md) añade herramienta restringida a bases `_test` con
`NODE_ENV=test`: status de solo lectura, up y down hasta objetivo explícito.
Registra etapa, nombre/lote, duración y código sin SQL, URL o mensajes del motor.
No limpia datos ni elude protecciones; documentado en testing-database.md.

Reproducción dirigida: 36/36 pruebas anteriores aprobadas en PostgreSQL limpio;
12 unitarias nuevas y dos integraciones CLI reales aprobadas. Un rechazo con
acreditaciones persistidas identifica P0001 y conserva datos. Esa reproducción
controlada no demuestra la causa de los fallos históricos. Lint y formato global
aprobados; npm test completo: 2029/2029 unitarias (117 suites) y 688/688
integraciones (63 suites), aprobadas. Resultados en la spec; entorno temporal
retirado. PR en [Markdown](evidence/SEARCH-01/descripcion-pr.md). Sin modificar
migraciones, dependencias, límites de tiempo, negocio o pruebas anteriores.
Git exclusivamente humano, última base conocida `d7ea282` sin nueva comprobación.
Edwin revisor propuesto, sin aceptación ni aprobación atribuida. Implementación
local preparada, revisión humana e integración pendientes; asistencia de Codex
en código/pruebas/docs.

## David — generación mediante renovación, sección 3 del recorrido, 4 de noviembre de 2026

El solicitante eligió expresamente «Repetir el patrón y reutilizar la renovación
existente». [ROUTE-SHEETS-08 §19](specs/ROUTE-SHEETS-08.md#19-sección-3-del-recorrido-repetir-el-patrón-mediante-renovación)
registra la decisión y el contrato; [SEARCH-01](specs/SEARCH-01.md) actualiza el
plan. Se reutilizan caso de uso, endpoint y pantalla existentes: copia del patrón
con mismos buses, desplazamiento de L días, identidades nuevas, revalidación y
destino DRAFT. Solo publicar explícitamente habilita el período comercial.
No se crea un generador duplicado ni se habilitan rotación, scheduler u optimización.

Sección documental preparada; código/contratos y enlaces locales contrastados.
Sin nuevas ejecuciones de lint, formato, pruebas o arranque al no modificar
producto/pruebas. Los resultados de sección 2 conservan su alcance histórico.
Revisión humana e integración pendientes, sin cierre completo de RN-31.
Git exclusivamente a cargo del humano, sin comandos ejecutados por el asistente.
Última base conocida `d7ea282`, sin nueva consulta de rama/remoto. Asistencia de
Codex en contraste y documentación. Próximo trabajo independiente del plan:
diagnóstico de migraciones de la sección 4, sin atribuir aceptación de Edwin.

## David — ciclos confirmados, sección 2 del recorrido, 4 de noviembre de 2026

El solicitante autorizó continuar con la sección 2 del plan de
[SEARCH-01](specs/SEARCH-01.md), bajo los contratos ROUTE-SHEETS-04/07/08.
Dos recorridos nuevos en la suite de renovación comprueban búsqueda/horizonte
antes y después de publicar, publicaciones simultáneas sin duplicación, rechazo
del tercer período sin cupo y liberación exacta al fin exclusivo del primero.
La preparación del tercer borrador usa reloj inyectado y PostgreSQL reales; no
publica ni renumera los ciclos anteriores. La publicación vuelve a validar el
límite con su reloj. Viajes, inventarios, ciclos y serie previos se conservan
iguales; no se crean reservas/ventas para esta cobertura.

Suite dirigida: 14/14 integraciones con arranque real aprobadas. Lint y formato
backend aprobados; 2017/2017 unitarias y repetición completa de integración
686/686 (62 suites) aprobadas. La primera fase global de integración se detuvo
sin resumen y se repitió; detalle y límites de la evidencia en
[ROUTE-SHEETS-08](specs/ROUTE-SHEETS-08.md). Sin cambios de producto, migraciones,
dependencias o pantallas. Los fallos de reversión de la sección 1 no se
reprodujeron; no se atribuye una corrección ni diagnóstico nuevo. Entorno
temporal retirado. Git exclusivamente a cargo del humano, sin comandos
ejecutados por el asistente. Última base conocida de esta conversación `d7ea282`,
sin nueva verificación de rama/remoto. Revisión humana e integración pendientes.

## David — SEARCH-01, sección 1 de verificación del recorrido, 4 de noviembre de 2026

El solicitante autorizó dividir ciclos/búsqueda en secciones e implementar solo la
primera. [SEARCH-01](specs/SEARCH-01.md) registra el plan: búsqueda por embarque,
ciclos confirmados, contrato de generación automática moderna y deuda técnica de
migraciones. Las secciones posteriores no se implementan en este incremento.

Se añade una prueba de integración de viaje nocturno a la suite de consultas
comerciales: borrador fuera de venta, publicación real, fecha local distinta en
origen/parada, tarifa explícita no aditiva, lecturas sin nuevos viajes/ciclos y
frecuencia inactiva excluida. La suite dirigida aprobó 7/7 con servidor real y
PostgreSQL 16.13 aislado. Backend lint y formato global aprobaron; 2017/2017
unitarias aprobaron. Integración general: 654/684 aprobadas, 30 fallos en siete
suites al ejecutar `migrate.js down`; causa pendiente de diagnóstico, sin atribuir
a timeout. Resultado global fallido; detalle en la spec. Entorno temporal retirado.

Sin cambios de producto, migraciones, dependencias declaradas o pantallas; sin
revisión humana ni cierre de RN-31. Git queda exclusivamente a cargo del humano:
no se ejecutaron comandos de consulta, cambio de rama, commit ni publicación en
esta sección. Última base conocida de la conversación: `d7ea282`, sin nueva
verificación de rama/remoto. Asistencia de Codex en pruebas y documentación.
## Boletos y correo — preparación de BOLETOS-02, 4 de noviembre de 2026

En `feature/BOLETOS-02-envio-correo`, basada en `origin/develop` `c9d14bf`,
se preparó el [borrador BOLETOS-02](specs/BOLETOS-02.md) para entregar boletos y
avisos por correo. `smtp-mailer.js` existe, pero CORREO-01 no tiene cola ni
trabajador compartido. La rama remota BOLETOS-01 (`2dac0c0`) emite QR y excluye
correo; no está en la base comprobada. Bookings no guarda los correos por
pasajero/responsable y Pagos no expone aún el evento de corrección. Faltan los
acuerdos con Shirley, Leslie, Edwin y Pablo indicados en la spec.
El solicitante confirmó emitir al confirmar la venta, adjuntar el QR como imagen
e incluir el aviso de corrección. Son decisiones funcionales registradas en la
spec; no equivalen a aprobación técnica de los módulos afectados.
El solicitante autorizó el primer incremento de Pablo: SMTP admite un único PNG
validado sin cambiar el envío de texto. Pruebas dirigidas 21/21, lint y formato
backend aprobados. Suite global: 2025 unitarias aprobadas y 687/688
integraciones; la reversión de migración de Flota falló también sola (8/9).
Contrato en `9f138a3`; puerto y pruebas en `c4f001a`.
Pendientes revisión humana e integración de BOLETOS-02.

## Pablo — AUTH-WEB-03, pantallas administrativas, 4 de noviembre de 2026

En `feature/AUTH-WEB-03-administracion`, creada desde `origin/develop`
`d7ea282`, Pablo aprobó el contrato de [AUTH-WEB-03](specs/AUTH-WEB-03.md).
Pablo confirmó agregar consulta de cooperativas para poder asignar un
administrador a una cooperativa ya creada. Se implementaron tres pantallas:
alta de cooperativa y administrador por `SYSTEM_ADMIN`, y alta de oficinistas
por `COOPERATIVE_ADMIN` con cooperativa de la sesión. El recorrido real de
cooperativa → administrador → oficinista, rechazo por rol y móvil aprobó.
Backend lint/formato, 2018/2018 unitarias, 687/688 integraciones y frontend
lint, 352/352 pruebas aprobaron. La única falla global fue una reversión de
migración de Flota, que pasó 9/9 sola con base nueva; detalles en la spec.
En commits locales por cambio lógico; sin publicación, revisión humana ni
integración de esta tarea.

## Pablo — AUTH-CORREO-01 publicada y conciliada con develop, 4 de noviembre de 2026

La rama `feature/AUTH-CORREO-01-recuperacion-cuenta` contiene la solicitud
durable, el trabajador reintentable, enlace de 20 minutos, confirmación atómica,
revocación de sesiones y dos pantallas enlazadas desde login. Los cambios
están publicados en commits atómicos en la PR #97; sin integración.
El trabajador está apagado por defecto y exige SMTP y `PUBLIC_WEB_ORIGIN` para
habilitarlo. La respuesta 202 mantiene un tiempo mínimo configurable de 300 ms
para reducir diferencias observables entre cuentas. No se envió correo real.
Validación dirigida, frontend 326/326 y recorrido de navegador con backend/DB
reales aprobaron; el token QA del recorrido se insertó como hash para simular
el correo. Las acciones terminadas se purgan a los siete días, sin borrar
enlaces vigentes. Backend lint/formato, 1962/1962 unitarias y 666/666 integraciones
con PostgreSQL aislado aprobaron. [Detalle](specs/AUTH-CORREO-01.md).
La rama incorpora `origin/develop` `432ae27`, incluyendo AUTH-WEB-02 y DOCS-02;
el login conserva ambos enlaces y la imagen incluye las tres pantallas.
La conciliación aprobó lint y formato backend, lint frontend, 2006/2006 pruebas
unitarias y 677/677 integraciones con PostgreSQL aislado, 338/338 pruebas
frontend y la construcción de la imagen frontend.
Pendientes: configurar y comprobar SMTP con buzón propio, revisión humana
e integración.

Actualización del 10 de noviembre de 2026: Edwin configuró el SMTP real en la pila QA local (`develop` `162c80b`). La recuperación pedida por Pablo quedó `ACCEPTED` en el primer intento, y Edwin confirmó que el correo llegó y que el enlace funcionó. El enlace depende de `PUBLIC_WEB_ORIGIN`, hoy un túnel temporal. [Detalle](specs/AUTH-CORREO-01.md).

## Pablo — AUTH-CORREO-01, primer incremento histórico, 4 de noviembre de 2026

Pablo cerró el contrato y autorizó implementar. En
`feature/AUTH-CORREO-01-recuperacion-cuenta` existe un primer incremento sin
commit ni publicación nueva: migración de acciones/contadores, endpoint público
`POST /api/v1/auth/password-reset` con CSRF, 202 uniforme, límites por IP y
correo y enfriamiento. Solicitudes concurrentes se serializan en PostgreSQL.
La petición no envía correo ni genera token. Auth dirigido: 16/16 integraciones
aprobadas; backend lint y formato aprobaron. Suite global con PostgreSQL aislado:
1946/1946 unitarias y 655/655 integraciones aprobadas. Arranque real con base
de prueba: `/api/v1/health` respondió 200 y cierre ordenado.
Pendientes: trabajador SMTP, token y consumo atómico, revocación de sesiones,
pantallas, revisión humana e integración.

## Pablo — borrador de recuperación de cuenta, 4 de noviembre de 2026

En `feature/AUTH-CORREO-01-recuperacion-cuenta`, creada desde `origin/develop`
`5ff50d9`, se prepara [AUTH-CORREO-01](specs/AUTH-CORREO-01.md). Pablo confirmó
recuperación para todos los roles, enlace de 20 minutos (reemplaza 30) y
revocación de sesiones. Tras recibir la respuesta de Edwin, adoptó el diseño de
trabajador, reintentos, reemisión, límites y respuestas HTTP. La spec separa
esta tarea de verificación de correo y AUTH-WEB-02. Faltan clasificación de
errores en el adaptador SMTP, diseño operativo del trabajador y revisión del
cambio; `auth_email_actions` y `PUBLIC_WEB_ORIGIN` aún no existen en esta base.
Actualización documental para la draft PR #97; `origin/develop` `5c48d22` se
incorporó localmente en `cf200e3`, sin conflictos. Backend lint/formato y
1946/1946 unitarias aprobaron; 650/651 integraciones aprobaron y la reversión
de migración de Fleet falló también al repetirla sola. Frontend lint y 319/319
pruebas aprobaron; el backend arrancó y health respondió 200 con PostgreSQL
aislado, luego retirado. Detalles en la spec. Sin código propio, revisión humana
ni integración de esta PR.

## Pablo — pantalla de registro de clientes, 4 de noviembre de 2026

En `feature/AUTH-WEB-02-registro-cliente`, creada desde `origin/develop`
`5ff50d9`, se implementó localmente [AUTH-WEB-02](specs/AUTH-WEB-02.md): página
pública de registro de CUSTOMER que usa el endpoint AUTH-04 existente, el cliente
HTTP/CSRF compartido y la identidad visual de transViaje. Pablo confirmó
confirmación de contraseña, paso al login con correo precargado y retorno a la
reserva tras confirmar `auth/me`; no hay login automático ni redirección externa.
Los errores conocidos son genéricos y una respuesta incierta no reenvía el POST.
Navegación e imagen frontend incluyen la página. La suite frontend aprobó 331
pruebas; el lint dirigido pasó, Docker construyó la imagen final y Chrome
recorrió el flujo con API simulada.
El smoke existente de portada aprobó escritorio, móvil, teclado, destinos y
zoom CSS 200 %; el enlace de login no reprodujo un fallo en esta ejecución.

Una comprobación posterior con copia temporal de PR #94 (`1eb0210`) y esta
pantalla aprobó el recorrido real de registro, login y retorno a reservas con
PostgreSQL/Nginx/backend saludables. No acredita el arranque de `main` ni
`develop` antes de integrar el hotfix; detalles en la spec.

Pendientes: inspección visual, revisión humana y resolución del fallo de lint
previo de `backend/src/server.js` en la base. Sin push, PR ni integración. Las filas históricas inferiores no
se actualizan por inferencia.

## Pablo — conciliación documental de defectos académicos, 4 de noviembre de 2026

En `feature/DOCS-02-politica-defectos`, conciliada con `origin/develop`
`3695655`, [DOCS-02](specs/DOCS-02.md) alinea AGENTS.md, CONTRIBUTING.md y el
protocolo de errores inducidos con la decisión de Edwin registrada para v0.1.0:
la entrega no incluye defectos deliberados. Los candidatos de ACADEMICA-01
siguen como propuestas históricas. El fallo de arranque de `server.js` no se
reclasifica como académico. La resolución conserva tanto esta evidencia como la
de AUTH-WEB-02 anterior. Revisión humana e integración siguen pendientes; las
filas históricas inferiores conservan su fecha y evidencia.

## INTEG-01 — continuación local T7, T6b y composición, 4 de noviembre de 2026

Edwin solicita completar las conexiones pendientes y confirma acreditación manual específica hasta el embarque. Sobre `d9ee164`, en `feature/INTEG-01-T6-compra-comercial`, quedan cambios sin commit: carga autorizada con lector público real de Reservas y reloj propagado; servidor con una sola composición sin `_isMockFunction`; revisión de nacimiento/discapacidad por CLERK, auditada por contexto y con vencimiento al embarque, sin documentos/imágenes. La compra productiva consume ese proveedor persistido; no hay autoacreditación ni verificador favorable simulado. API nueva descrita en [INTEG-01-T6b](specs/INTEG-01-T6b.md); conexiones/evidencia en [INTEG-01](specs/INTEG-01.md).

Validación propia final: **npm test aprobado, 1929/1929 unitarias y 649/649 integraciones** (168 suites), Windows Node 24 y PostgreSQL 16.13 efímero aislado. Incluye cuatro cargas autorizadas originales, arranque real, revisión humana mediante API y compra sin dobles de acreditación, aislamiento/CSRF, decisiones negativas y reversiones protegidas. Lint, formato de todos los JS tocados/nuevos y diff aprobados. `format:check` global sigue fallando en 15 archivos sin cambios en esta continuación; cero avisos corresponden a los archivos modificados. No se amplían timeouts, no se editan migraciones existentes ni se leen `.env`.

Sin commits/push/merge/PR nuevos, sin integración ni cierre humano. FLEET-08 se conserva intacto y fuera del alcance. No se implementan pantallas nuevas, emisión sin pago ni acreditación por servicio externo. La evidencia anterior se conserva como historia, no como estado de estos cambios.

## DOCS-01 — documentación general, 4 de noviembre de 2026

| Spec / responsable | Estado y evidencia | Próximo paso |
|---|---|---|
| [DOCS-01](specs/DOCS-01.md) / David | Actualización documental local sobre `64f39cd` en `feature/DOCS-01-actualiza-documentacion-general`, rama creada por David. README/CONTRIBUTING y guías frontend alineados con stack, servicios, scripts, estructura y alcance presentes; sin promesas de políticas/hooks/comité no confirmados. LICENSE intacto, declaración GPL-3.0-only coherente. Enlaces relativos y comandos contrastados estáticamente; diff revisado. No ejecutadas suites de producto ni arranques por ser cambio solo documental; no se leyó `.env`. | Revisión humana y comprobación del recorrido por otro integrante pendientes. No integrada/cerrada. Sin commit, push o merge. |

## Leslie — Reservas y cotización configurada, 4 de noviembre de 2026

En la rama local `feature/BOOK-06-L04-T5-leslie` se conectó el arranque de
Reservas con el catálogo comercial de Route Sheets y la tarifa publicada,
incluyendo tramo, política y revisión tarifaria en el resumen. Se añadió el
cálculo configurable en centavos para recargo VIP y el mayor descuento elegible,
sin acumular categorías empatadas. Payments quedó conectado al puente real de
recepción de comprobantes mediante el módulo de Reservas.

La pantalla existente de Reservas se verificó con 37/37 pruebas unitarias,
lint, prueba de contenedor y recorrido de navegador con API/PostgreSQL reales
aprobados. El recorrido cubrió autenticación, CSRF, teclado/foco, aceptación,
cambio de tarifa, respuesta perdida, recuperación, sesión revocada y 503 sin
inventario ficticio. Backend terminó con 1776/1776 pruebas unitarias y 564/564
integraciones PostgreSQL aprobadas en esta línea de trabajo.
La evidencia está en
[BOOK-05-L01](evidence/BOOK-05-L01/2026-11-04-cotizacion-configurada.md).

Pendientes de implementación: historial/acceso invitado y mutaciones de
rechazo/liberación de comprobantes,
además de revisión humana e integración remota. No se hizo commit, push, merge
ni PR.

La decisión del equipo del 4 de noviembre autorizó cerrar esos contratos. Como
primer incremento de `BOOK-09-L07` ya se añadió la migración de ciclo de venta,
el adaptador transaccional real y su composición con Payments. La prueba de
migración del catálogo pasó 19/19 y la prueba de venta PostgreSQL 2/2. El
rechazo con justificación, historial y acceso de invitado siguen siendo los
siguientes incrementos, no se declaran terminados por esta implementación.

## PAGOS-02 — prueba conjunta con Reservas real, actualizada el 3 de noviembre de 2026

Las PR #54 y #55 están integradas; también las PR #60 y #62. La rama de trabajo es codex/PAGOS-02-pr56, con la cabeza de #56 15218ae conciliándose localmente con develop c95cc73. El proveedor de QA se obtuvo de c95cc732b7a895fc3f4d1b00f39aa1dd9fb2345e y se montó desde un snapshot temporal.

La prueba conjunta con Auth, PostgreSQL aislado y archivos privados reales aprobó sus 12 grupos. La regresión del candidato aprobó 1747 pruebas unitarias y 545 integraciones; lint y Prettier de package.json y del script CJS aprobaron. format:check global continúa fallando en 17 archivos previos de Route Sheets. Para resolver la carga ESM del snapshot se instalaron allí sus dependencias bloqueadas con npm ci; no se actualizaron versiones ni archivos del producto.

La prueba no acredita mutaciones productivas, aceptación real de comprobantes ni venta. #56 continúa en borrador; falta completar y registrar el merge local, publicar la rama y obtener revisión de Pablo y resultado de CI. [Spec §19](specs/PAGOS-02.md#19-prueba-conjunta-con-el-proveedor-integrado-3-de-noviembre-de-2026), [evidencia](evidence/PAGOS-02/2026-11-03-contrato-real.md) y [descripción](evidence/PAGOS-02/descripcion-pr-prueba-real.md).

## PAGOS-02 — resolución local de conflictos de PR #55, 3 de noviembre de 2026

PR #55 publicada en `7448e1a`, con aprobación de Pablo registrada sobre esa
cabeza. Resolución excepcional solicitada por Pablo incorpora `origin/develop`
`feb7f75` en la misma rama y conserva tanto `createPaymentReviewModule` de #55
como `createPaymentReceiptModule` y `createBookingPaymentProofNotifier` de
develop. También conserva íntegra la fotografía PAGOS-01 inferior. Lint, formato
del archivo conciliado, comprobación de las cuatro exportaciones, 84 pruebas
dirigidas y las 1742 unitarias aprobaron con Node 24.21.0. La integración no se
repitió porque Docker Desktop estaba apagado; no se leyó `.env` ni se usó otra
base. La aprobación anterior no se atribuye automáticamente a la nueva cabeza.
Publicación de la resolución autorizada por Pablo; no integrada/cerrada.
[Spec](specs/PAGOS-02.md#18-consumidor-http-de-lectura-con-contexto--3-de-noviembre-de-2026)
y [evidencia](evidence/PAGOS-02/2026-11-03-lector-contexto.md).

## PAGOS-01 — puente interno de recepción preparado, 3 de noviembre de 2026

Base develop `b4fe717` con PR #60 integrada; rama
`feature/PAGOS-01-puente-recepcion`. Consulta pública interna del comprobante/outbox
persistidos y adaptador estricto del receptor de Bookings, sin proveedor simulado
en esta capacidad nueva. Aceptación, rechazo confirmado y resultado incierto
clasificados sin compensación por errores genéricos. No activa rutas/servidor:
conectar UPLOAD_PROOF y Auth reales sigue como siguiente incremento.
37 pruebas nuevas dirigidas; regresión completa 1686 unitarias + 525 integraciones
aprobadas, 127 suites. Lint y formato propio aprobados; 17 pendientes globales
ajenos. Arranque salud 200 y Pagos sin sesión 401. Sin UI, dependencias,
migraciones o pruebas previas modificadas. Sin commit/PR/revisión humana nueva;
no integrada/cerrada. Validación de formatos local y PR #55/#56 siguen separadas.
[Spec](specs/PAGOS-01.md#16-puente-interno-de-recepción-real--3-de-noviembre-de-2026),
[evidencia](evidence/PAGOS-01/2026-11-03-puente-recepcion.md) y
[descripción de PR](evidence/PAGOS-01/descripcion-pr-recepcion.md).

## PAGOS-WEB-01 — bandeja web preparada para revisión, 2 de noviembre de 2026

Shirley precisó «Por ahora termina la pantalla y prepara la PR». Rama
feature/PAGOS-WEB-01-bandeja-pr sobre develop comprobado 5abc36d; conserva
Frecuencias y separa los borradores previos. Pantalla CLERK con listado real,
paginación, archivo privado, estados accesibles y diseño transViaje. Cabecera
no-store en Payments para listados/bytes privados; sin reglas nuevas de Reservas.

168 pruebas frontend y navegador con imagen/proxy/Auth/PostgreSQL reales
aprobados. Backend: lint aprobado, 1298 unitarias y 372 integraciones aprobadas;
formato global fallido en 17 archivos previos. Arranque real: salud 200 y Pagos
sin sesión 401. Reservas sigue simulado: no acredita venta completa. Sin commits,
push, PR publicada ni revisión humana nueva; no integrada/cerrada.
[Spec](specs/PAGOS-WEB-01.md), [evidencia y límites](evidence/PAGOS-WEB-01/2026-11-02-verificacion.md)
y [descripción de PR](evidence/PAGOS-WEB-01/descripcion-pr.md). Revisor Pablo pendiente.

## D-06 — creación de frecuencias, sección 2 local, 2 de noviembre de 2026

Sobre ab27485, David autorizó la conexión real y solo la preparación necesaria de la prueba anterior del widget. [FREQUENCIES-WEB-01 §12](specs/FREQUENCIES-WEB-01.md#12-sección-2--sesión-api-y-empaquetado) documenta sesión/rol/tenant verificados, cliente HTTP/CSRF compartido, POST sin tenant, protección contra doble envío, errores comprensibles y bloqueo ante alta no confirmada. Éxito presenta ID/resumen real en lectura; crear otra frecuencia limpia y revalida. Página/módulos/CSS incluidos y comprobados desde imagen real. Sin modificaciones a backend, login, transporte, navegación global, dependencias ni migraciones.

Frontend: lint y **144 unitarias aprobadas (16 nuevas)**; **7 comprobaciones previas del widget y 10 recorridos nuevos con API/imagen/PostgreSQL reales aprobados**, incluido aislamiento entre cooperativas, pérdida de recepción tras persistir y caída de API. Preparación del smoke anterior adaptada con autorización, aserciones intactas. Capturas móvil/escritorio inspeccionadas. Backend general: lint aprobado, **1297 unitarias y 371 integraciones aprobadas, una falla por timeout conocido de fotos de Fleet**. Formato propio aprobado; 41 avisos globales previos. API real bajo imagen Node 24; suite completa Node 24 pendiente (host 22.19.0). Entornos efímeros retirados; sin .env leído. Implementación local, sin commit/PR/merge ni aprobación humana nueva. Listado/estado y hoja manual siguen como tareas separadas; accesibilidad ampliada pendiente según spec. Evidencia inferior conserva estados históricos.

## D-06 — creación de frecuencias, sección 1 local, 2 de noviembre de 2026

Sobre 954e7fc, David autorizó sección 1 y confirmó Q1: capturar valores por tramo del registro aclarando que el precio comercial se configura en la hoja. [FREQUENCIES-WEB-01 §11](specs/FREQUENCIES-WEB-01.md#11-sección-1--formulario-local) documenta formulario, paradas ordenables, resolución ANT, hora/medianoche, revisión local accesible y descarte de valores de enlaces afectados. Página sin API/sesión/POST; no registra ni simula altas. Estado/validación separados de vista y renderizado seguro; DESIGN.md aplicado con CSS local sin cambiar estilos comunes.

Frontend: 128 unitarias aprobadas (13 nuevas), lint y 7 comprobaciones de navegador con teclado/móvil/contraste aprobadas, cero solicitudes API; capturas inspeccionadas. Backend: lint aprobado; 1297 unitarias y 371 integraciones aprobadas, una falla por timeout conocido de fotos de Fleet. Formato de cambios aprobado; formato global conserva 41 pendientes previos. Node 24 pendiente; PostgreSQL temporal retirado. No se modifican backend, dependencias, migraciones, pruebas previas ni empaquetado. Sección 2 pendiente de autorización: sesión, envío real y Docker. Q1 queda resuelto; los pendientes inferiores conservan contexto histórico. Sin commit/PR/revisión humana nuevos inferidos.

## D-06 — creación de frecuencias, sección 0 documental, 2 de noviembre de 2026

David confirmó D-06 como pantallas operativas y autorizó solo sección 0 de su primera tarea. Rama feature/FREQUENCIES-WEB-01-creacion-frecuencias, inicialmente limpia sobre 1daa3c4 (D-04/PR #49 integrada en la historia local; sin fetch). [FREQUENCIES-WEB-01](specs/FREQUENCIES-WEB-01.md) define alta por COOPERATIVE_ADMIN, ANT obligatoria, inmutabilidad posterior, paradas ordenadas, cliente HTTP/sesión compartidos y adopción de DESIGN.md. Tres secciones/un commit por sección: documentación, formulario local y conexión API real.

Q1 pendiente antes de implementar: el POST actual exige precios consecutivos históricos, mientras la tarifa comercial corresponde a la hoja. Propuesta: capturarlos explícitamente con ayuda que distinga ambos usos; alternativa, adaptación backend en otra tarea. No fabricar valores ni sumar tramos para ventas. El alta solo guarda nombres de paradas; horarios fechados se programan en la hoja, sin afirmar que existan horarios normativos de parada en la frecuencia. Listado/estado y hoja manual son tareas separadas; desactivación al cierre del ciclo y lecturas HTTP de buses/tarifario requieren revisión antes de esas pantallas. Renovación/excepciones quedan fuera hasta sus contratos implementados.

Cambios solo Markdown; sin pruebas funcionales, producto, dependencias, commits ni publicación. Spec en preparación documental, no aprobada por Leslie/Pablo ni integrada. Próximo paso: confirmar Q1 y autorizar sección 1. La evidencia inferior conserva estados históricos.

## D-04 — sección 2 local, 2 de noviembre de 2026

Sobre 2e3cdca, David confirmó Q5 y autorizó API interna `tripQueries.findBookableById` y `findBookableForSegment`, sin GET público ni cambios en Bookings. [ROUTE-SHEETS-07 §14](specs/ROUTE-SHEETS-07.md#14-sección-2--consulta-comercial-por-embarque) documenta identidad estable, copias congeladas, cierre por parada y horizonte de ciclos publicados. Lectura coherente de tablas propias y fuentes mediante APIs públicas, liberando la conexión antes de consultar otros módulos. La consulta no reserva asientos; Leslie debe conectar el control por par y las ocupaciones en Bookings.

1297 unitarias globales aprobadas; integración global: 370 aprobadas y una falla por timeout en bus-photo-storage, reproducida aisladamente (17 aprobadas/una falla), sin modificar esa prueba ni su límite. Comprobación final de las 36 nuevas registrada en §14. Lint y formato de cambios aprobados; formato global conserva 41 pendientes anteriores. Node local 22.19.0; Node 24 pendiente. Sin dependencias, migraciones ni pruebas anteriores modificadas; revisión humana/integración remota pendientes, sin commit/PR/merge ejecutados. Los estados inferiores conservan evidencia histórica.

## D-04 — sección 1 local, 2 de noviembre de 2026

En feature/ROUTE-SHEETS-07-viajes-comercializables sobre 4e5c8df, David solicitó sección 1 y confirmó Q1–Q4: publicaciones nuevas, captura atómica, copia propia de asientos desde Fleet de solo lectura y vínculo explícito de serie/ciclos sin renovación automática. [ROUTE-SHEETS-07 §13](specs/ROUTE-SHEETS-07.md#13-sección-1--captura-comercial-al-publicar) documenta cuatro tablas nuevas, identidades estables, copias inmutables por hoja/bus, referencias al recorrido/tarifa y respuesta de publicación con manifiesto comercial. Hoja histórica publicada no se reconstruye; ciclo siguiente requiere seriesId explícito y período consecutivo de igual duración.

53 pruebas nuevas aprobadas (34 unitarias/19 integración con servidor/proveedores reales). **Final: npm test aprobado, 1267 unitarias + 366 integraciones = 1633**, con arranque real comprobado; lint, formato de cambios y diff aprobados. Preparación de pruebas antiguas/listas de limpieza y preparación de reversión de programación adaptadas con autorización expresa, sin cambios a comprobaciones/timeouts. 74 enlaces locales válidos; PostgreSQL temporal busesuta-trips-s1 retirado. Formato global conserva 41 pendientes previos y Node 24 sigue sin verificar. Sin dependencias nuevas, migraciones históricas modificadas, commit/PR nuevo o aprobación humana atribuida. Q5 y sección 2 pendientes: no tripQueries productivo ni integración de compra con Bookings. Evidencia inferior conserva los pendientes históricos ya respondidos.

## D-04 — sección 0 documental, 2 de noviembre de 2026

En `feature/ROUTE-SHEETS-07-viajes-comercializables`, inicialmente limpia sobre 1dcbd6d, David solicitó sección 0. Esa historia integra D-03/PR #48; no se confunde con una implementación de Viajes. [ROUTE-SHEETS-07](specs/ROUTE-SHEETS-07.md) queda Borrador: identidad estable, captura comercial al publicar, recorrido/embarque, contratos propuestos y tres secciones/un commit por sección. Sin código, migraciones, commit/PR nuevo ni revisión humana inferida.

Pendientes Q1–Q5: creación atómica de viajes, propiedad/consistencia del inventario congelado con Edwin, alcance de hojas históricas, vínculo verificable de ciclos y consulta por embarque con Leslie. Fleet entrega asientos actuales pero no versión por hoja; Bookings aún no comprueba hora del embarque elegido. No basta el ID de frecuencia ni la ventana antigua de hoy+28 días. Puede avanzar el acuerdo documental; no declarar lista la comercialización completa. Revisar §10 antes de sección 1; no atribuir respuestas nuevas a otros integrantes. Solo Markdown, sin nuevas pruebas funcionales.

## D-03 — sección 2 local, 2 de noviembre de 2026

David solicitó sección 2 en `feature/programacion-multifrecuencia-persistida`, limpia sobre ec9556e (sección 1 guardada por el humano). PUT/GET de programación con administrador/CSRF/tenant verificados, lectura consistente y revisiones independientes; publicar exige programación revalidada y congela tarifa/estado en la misma transacción. Se conservan snapshots/reintentos históricos; rutas antiguas y sus carreras no eluden validación integral. Composición conectada al servidor real, sin nuevos algoritmos, migraciones o dependencias en este incremento. [Spec §14](specs/ROUTE-SHEETS-06.md#14-sección-2--api-y-publicación-integradas-localmente) contiene contrato/evidencia.

Preparación de pruebas antiguas adaptada con autorización expresa, sin modificar sus comprobaciones. 58 pruebas nuevas (26 unitarias/32 HTTP); 72 dirigidas aprobadas incluyendo congelación tarifaria. **Final: npm test aprobado, 1129 unitarias + 329 integraciones (1458)** y arranque real comprobado. Se conserva evidencia de un fixture nuevo duplicado corregido y de un timeout intermedio de Fleet; seis pruebas de esa suite aprobaron aisladas sin cambios y la global final también aprobó, sin modificar timeouts. Lint/formato de cambios y diff aprobados; 59 enlaces locales válidos. Formato global conserva 41 pendientes previos; repetir bajo Node 24 controlado sigue pendiente (local 22.19.0). PostgreSQL temporal busesuta-programming-s2 retirado. D-04/05 y frontend siguen pendientes; no commit, PR, aprobación humana ni integración de esta sección inferidos. La evidencia inferior conserva sus estados históricos.

## D-03 — sección 1 local, 2 de noviembre de 2026

En `feature/programacion-multifrecuencia-persistida` sobre 2890d2b, David solicitó sección 1 y confirmó P1–P4 de [ROUTE-SHEETS-06](specs/ROUTE-SHEETS-06.md). Guardado transaccional de programación completa con revisión, servicios/fechas/puntos, identidades estables, disponibilidad, traslados y bloqueos; consultas públicas reales de Fleet/Frecuencias, compromisos entre hojas, rollback y auditoría. Migración nueva conserva datos legados sin tiempos inventados; [ADR 0006](adr/0006-serializacion-de-programacion.md) documenta lock de escritura global del módulo y su coste de paralelismo. No SQL de otro módulo ni nuevos endpoints.

El solicitante autorizó solo listas TRUNCATE de cuatro suites antiguas para las siete tablas nuevas; escenarios y comprobaciones intactos. Dependencias restauradas del lock, sin cambios de versiones. Verificación final: **1103 unitarias + 297 integraciones aprobadas (1400)**, incluidas 57 nuevas; lint y formato de cambios aprobados. Formato global mantiene 41 archivos previos pendientes, cuatro migraciones históricas preservadas. Diff revisado/comprobado; 60 enlaces locales válidos. PostgreSQL efímero busesuta-programming-s1 retirado. Node local 22.19.0; repetir bajo Node 24 controlado sigue pendiente: revisión automática rechazó el montaje/copia del código en la imagen local no verificada, acción no ejecutada. Sección 2 (HTTP/publicación) y D-04/05 no implementadas; no commit/PR nuevo ni aprobación humana inferida. La evidencia de sección 0 inferior conserva su contexto histórico y sus decisiones ya fueron respondidas.

## D-03 — sección 0 documental, 2 de noviembre de 2026

David solicitó preparar sección 0 en `feature/programacion-multifrecuencia-persistida`, base `8fdf7e4`, inicialmente limpia y coincidente con la referencia local origin/develop (sin fetch). La historia contiene corrección de publicación `1e9d956`; no se atribuye nueva verificación del login ni inspección remota de PR. [ROUTE-SHEETS-06](specs/ROUTE-SHEETS-06.md) queda Borrador: contrato de persistencia/HTTP, identidad estable, revisión, compatibilidad tarifaria, conflictos entre hojas y migraciones nuevas, sin implementarlos.

Tres secciones/un commit por sección: 0 documentación, 1 persistencia y caso de uso, 2 HTTP y publicación. Antes de sección 1 confirmar propuestas P1–P4 de la spec (hoja/ciclo, ocupación de borradores, adopción legada y tiempos de paradas); no confundir con reglas ya acordadas de D-01. Consulta de Fleet bajo concurrencia requiere comprobar contrato público, sin SQL ajeno ni aprobación inventada. Viaje comercializable sigue en D-04, renovación/sustitución en D-05. Solo Markdown; sin pruebas funcionales nuevas, cambios de producto, commit o PR de D-03.
## AUTH-WEB-01 — pantalla sobre controlador integrado, 2 de noviembre de 2026

Fetch comprobado: origin/develop 8fdf7e4, merge de PR #42 confirmado a las
10:55:13 Ecuador. Su aprobación de Shirley cubre controlador/lint, no la pantalla.
Rama feature/AUTH-WEB-01-pantalla-login desde esa base; vista/página recuperadas
de b1f3761 y QA de 99c8a91, sin perder Fleet. [Spec sección 19](specs/AUTH-WEB-01.md).
Login real, imagen y 115 pruebas frontend aprobados; backend lint, 1068 unitarias
y 275 integraciones aprobados; 17 avisos de formato preexistentes pendientes.
Guardado atómico solicitado; sin publicación ni revisión humana nueva de pantalla. Documentos de
feature/ACUERDOS-01-dependencias-pagos resguardados en stash identificado
respaldo-documentacion-dependencias-pagos-antes-pantalla-login; no se mezclan
con este incremento ni se atribuyen como integrados.


## ROUTE-SHEETS-05 — adaptación de pruebas de publicación, 2 de noviembre de 2026

Rama `feature/ROUTE-SHEETS-05-corrige-pruebas-publicacion`, base comprobada `7ef2f25`, inicialmente limpia; contiene tarifario integrado en `1fb0ade`/PR #39. Tras el reporte humano de Pablo, David autorizó adaptar las dos pruebas antiguas al puerto transaccional vigente. Se conserva publicación con tarifa y error de hoja inexistente (404), añadiendo comprobaciones de contexto, frecuencia y congelación. Sin cambios de producción, migraciones, dependencias o D-03. Sin commit/PR nuevos ni revisión humana inferidos; no se inspeccionó remotamente PR #42.

31 pruebas dirigidas aprobadas; lint y formato del archivo cambiado aprobados. Repetición unitaria con acceso HTTP local permitido: 1022 pruebas aprobadas, 61 suites aprobadas/una fallida al cargar por busboy ausente. Formato global pendiente en 41 archivos previos, cuatro de ellos migraciones preservadas. Node local 22.19.0 frente a engine 24. Integración aislada: 179 aprobadas/una fallida; 15 suites aprobadas/8 fallidas (siete por busboy ausente y una por timeout de fotos). Recursos temporales de busesuta-publish-fix retirados, diff revisado/comprobado. Evidencia y alcance en [spec](specs/ROUTE-SHEETS-05.md); los pendientes históricos inferiores no sustituyen esta comprobación. Corrección local lista para revisión, sin afirmar suite global verde ni integración nueva.

## ROUTE-SHEETS-05 sección 2 — congelación y consulta locales

Rama feature/tarifario-hojas-ruta-spec sobre 4875147 (sección 1 guardada por el humano), inicialmente limpia. El solicitante pidió sección 2 y confirmó el contrato findPublishedByRouteSheetId/findPrice; sin atribuir respuesta individual nueva de Leslie. Publicación valida tarifa/asignaciones/recorrido, bloquea hoja y frecuencias por APIs públicas y congela copia/versionado/estado en una transacción. Reintentos idempotentes; lectura aislada e inmutable, null para ausencia y propagación de errores, sin precio cero ni suma de tramos como fallback. Migración nueva protege copia congelada; [ADR 0005](adr/0005-lecturas-publicas-en-transaccion.md) registra la sesión pública transaccional aplicada localmente, pendiente de revisión.

43 pruebas nuevas aprobadas (29 unitarias y 14 integraciones); junto a sección 1, 110 dirigidas aprobadas. Lint/formato de archivos cambiados aprobados; formato global fallido en 41 archivos previos. Unitarias globales: 1020 aprobadas/2 fallidas; 60 suites aprobadas/2 fallidas. Fleet no carga por busboy ausente y las dos fallidas de publicación usan el puerto/expectativa antiguos (una publica sin tarifa). Conservadas sin cambios; no se habilita publicación sin tarifa para ocultarlas. Revisión y adaptación autorizada de esas pruebas pendientes antes de integrar, sin tratarlas como defectos académicos.

Integración separada: 179 aprobadas/1 fallida, 15 suites aprobadas/8 fallidas (siete por busboy y una por timeout de fotos). Arranque de server.js intentado y bloqueado por busboy; Node 22.19.0 local frente a engine 24 requerido. PostgreSQL aislado busesuta-tariff-s2 con --env-file NUL; recursos temporales retirados al terminar. No .env de desarrollo, dependencias nuevas, commits ni publicación. Diff revisado/comprobado; evidencia completa y contrato en [spec §13](specs/ROUTE-SHEETS-05.md). Secciones implementadas no implican módulo integrado/cerrado ni conexión productiva con Bookings.

## ROUTE-SHEETS-05 sección 1 — tarifario de borrador local

En feature/tarifario-hojas-ruta-spec sobre 7519854, el solicitante confirmó mayor beneficio sin acumular, congelación al publicar, renovación a borrador, porcentajes 0–100 %/dos decimales y máximo histórico USD 99 999 999,99. No se atribuyen respuestas individuales de Leslie/Edwin. Sección 1 implementada localmente: PUT autenticado/CSRF, matriz completa por frecuencia asignada, política explícita en puntos básicos, recorrido desde API pública de Frecuencias y reemplazo transaccional con revisión esperada. Migración nueva agrega borrador/revisión/auditoría a route_sheets, sin modificar migraciones o pruebas previas. Sección 2 (congelación/publicación/consulta) sigue sin implementar; firma de lectura con Leslie pendiente.

Pruebas nuevas: 53 unitarias y 14 integraciones aprobadas, con autenticación y PostgreSQL reales; incluyen dos ediciones concurrentes, rollback y tenant/rol/CSRF. Lint aprobado; formato de cambios comprobado, global fallido en 42 archivos previos ajenos (router modificado formateado). npm test: 993 pruebas aprobadas, 60 suites aprobadas/1 fallida por busboy ausente, sin alcanzar integración. Integración separada: 165 aprobadas/1 fallida, 14 suites aprobadas/8 fallidas (siete no cargan por busboy y una supera timeout de fotos). Node local 22.19.0 frente a engine 24 requerido; arranque real intentado y bloqueado al cargar Fleet por busboy ausente. No se declara suite global/arranque aprobados ni se modificaron dependencias/timeouts.

PostgreSQL efímero busesuta-tariff-s1 con --env-file NUL, credenciales ficticias versionadas; recursos retirados al terminar. Evidencia y contrato en [spec](specs/ROUTE-SHEETS-05.md). Diff revisado/comprobado; sin commit, PR ni revisión humana de sección 1. Antes de integrar: restaurar entorno de dependencias/Node 24 y verificar suite/arranque; no confundir las limitaciones del entorno con defectos académicos autorizados.

## D-02 — preparación del tarifario por hoja, 1 de noviembre de 2026

| Spec / responsable | Estado comprobado | Próximo paso |
|---|---|---|
| [ROUTE-SHEETS-05](specs/ROUTE-SHEETS-05.md) / David | Borrador funcional; sección 0 documental completada en feature/tarifario-hojas-ruta-spec sobre 8886553, inicialmente limpia. Sin código, commit, revisión humana ni PR de D-02. | Resolver decisiones de §10 con Leslie/responsable comercial; luego autorizar sección 1. Sección 2 depende de configuración persistida y contrato de lectura. No requiere esperar implementación VIP para preparar dominio. |

Base local 8886553/PR #38 acredita integración de ROUTE-SHEETS-04 (D-01); no convierte su validación pura en endpoints/persistencia multifrecuencia. No se refrescó remoto en esta sesión. Secciones de D-02: 0 definición; 1 configurar tarifario de borrador; 2 congelar al publicar/exponer consulta. Un commit lógico por sección, ejecutado solo a petición humana.

Brechas comprobadas: precios consecutivos en Frecuencias, sin matriz pública ni copia comercial en publicación de hoja; BOOK-05 mantiene cálculo histórico que necesita contrato nuevo. No se autoriza cambiar código de Leslie/Edwin. Diff revisado, `git diff --check` aprobado y 52 referencias locales comprobadas sin destinos inexistentes (excluidos externos/anclas); cuatro documentos existentes y una spec nueva. No lint/Jest por cambio solo Markdown. No se presenta la entrega como terminada.

## ROUTE-SHEETS-04 sección 2 — implementación local

David solicitó sección 2 tras guardar sección 1 en 7be2587. Rama feature/programacion-multifrecuencia-spec inicialmente limpia. Patrón con cobertura por frecuencia/instante, agenda por bus, período explícito en días, límites de preparación/bloqueos y repetibilidad; ventana con reloj explícito, base incluida en dos ciclos, borradores excluidos de venta, límite exclusivo y renovación informativa sin renumerar historia. Cinco archivos nuevos de dominio y dos de pruebas; snapshots inmutables. Sin endpoints, persistencia, generación productiva, dependencias ni pruebas anteriores modificadas. Secciones 0–2 preparadas/implementadas; no equivalen a integración operativa de D-03/04/05.

93 pruebas nuevas aprobadas; 172 dirigidas aprobadas incluyendo sección 1. Lint global/formato nuevo aprobados; formato global fallido en 43 archivos previos. npm test falló por busboy ausente, sin alcanzar integración; repetición unitaria final con acceso local: 940 pruebas aprobadas, 58 suites aprobadas/1 fallida por carga de busboy. Integración separada en PostgreSQL aislado: 151 pruebas aprobadas/1 fallida; 13 suites aprobadas/8 fallidas (siete por busboy y una por timeout de fotos). Sin cambios a expectativas/timeouts. Docker temporal busesuta-rs04-s2 retirado; detalles en [spec](specs/ROUTE-SHEETS-04.md). Diff revisado y comprobado; commit de sección 2, revisión humana, restauración del entorno y suite global satisfactoria pendientes antes de integrar. No se ejecutaron commits.

## ROUTE-SHEETS-04 sección 1 — implementación local

David solicitó implementar sección 1 en feature/programacion-multifrecuencia-spec sobre f1a347f (sección 0 guardada por el humano). Validador puro de agenda implementado: fechas con offset, preparación, continuidad/traslados, disponibilidad inicial, REST/MAINTENANCE, aislamiento de snapshots y resultado inmutable; 79 pruebas nuevas aprobadas. No endpoints, BD, asignaciones persistidas, dependencias ni pruebas existentes modificadas. Sección 2 todavía sin autorización ni implementación.

Lint global aprobado y formato de los cuatro JS nuevos aprobado. Formato global fallido en 43 archivos ajenos. npm test inicial: 844 pruebas unitarias aprobadas/3 fallidas, 55 suites aprobadas/2 fallidas (busboy ausente y EACCES HTTP); no alcanzó integración. Repetición unitaria con acceso local permitido: 847 pruebas aprobadas, 56 suites aprobadas/1 fallida por carga de busboy. Integración independiente en PostgreSQL efímero aislado: 151 aprobadas/1 fallida, 13 suites aprobadas/8 fallidas (siete no cargan por busboy y una supera timeout de fotos). No se cambiaron expectativas ni timeouts. Suite global sigue fallida; detalles/reproducción en [spec](specs/ROUTE-SHEETS-04.md). Contenedor/red del proyecto de pruebas busesuta-rs04-s1 retirados al terminar. Diff comprobado sin errores; sin commit/PR/revisión humana ni integración de sección 1.

## Programación multifrecuencia D-01 — 1 de noviembre de 2026

| Spec / responsable | Estado y evidencia | Próxima acción |
|---|---|---|
| [ROUTE-SHEETS-04](specs/ROUTE-SHEETS-04.md) / David | Contrato definido por delegación del solicitante tras aceptación de propuestas con Edwin/Leslie reportada en chat. Rama feature/programacion-multifrecuencia-spec, base b60201e/PR #35, inicialmente limpia. Sin implementación, commit ni PR nueva. Se examinaron referencias locales, sin refresco remoto; no se certifican cambios externos posteriores. | El usuario autoriza secciones una a una: 1 validación pura de agenda; 2 patrón/ciclos/ventana. D-03 persistencia/HTTP, D-04 viajes y D-05 excepciones requieren sus propias specs antes de implementar. |

Decisiones: dos ciclos totales incluida base; confirmación antes de venta; ciclo en días y patrón manual; preparación explícita y traslados fechados; disponibilidad y cobertura completas; ventana referida al inicio del patrón, cierre al embarque. Ya no se tratan esos puntos como preguntas abiertas de D-01. Pendientes independientes: tarifas, inventario accesible, reubicación y contratos productivos. Revisor de código por confirmar; el acuerdo no equivale a revisión de PR.

Reparto aclarado por el usuario: tres secciones, un commit por sección. Sección 0 documental completada localmente, sin commit; secciones 1 (agenda) y 2 (patrón/ventana) pendientes de autorización de implementación. Cada futuro commit funcional incluye código, pruebas y su evidencia; no tres commits por sección.

Validación documental: `git diff --check` aprobado; 48 referencias locales en los documentos afectados comprobadas sin destinos inexistentes, excluyendo enlaces externos/anclas. Cuatro documentos existentes modificados y una spec nueva; ningún archivo funcional. No se ejecutan lint/Jest: sin código ni configuración ejecutable; ninguna prueba funcional nueva acreditada.

## Actualización documental de acuerdos — 1 de noviembre de 2026

Base local comprobada `0b4041e` (PR #33), coincidente con la referencia local origin/develop; no se refrescó el remoto en esta revisión. Rama limpia inicial `feature/acuerdos-funcionales-primera-entrega`. Las filas inferiores conservan evidencia histórica, no la fotografía de estos nuevos acuerdos.

| Spec | Responsable / estado | Evidencia y pendiente |
|---|---|---|
| [ACUERDOS-01](specs/ACUERDOS-01.md) | Preparación solicitada en chat; revisión documental local | Respuestas y apuntes consolidados en [acuerdos](acuerdos-primera-entrega.md); reglas/specs afectadas enlazadas. Sin código, commits, publicación, integración ni aprobación individual de otros integrantes. Revisor humano por designar. |
| [ACADEMICA-01](specs/ACADEMICA-01.md) | Borrador; responsable de introducción por confirmar | Dos candidatos visuales propuestos, ninguno introducido ni autorizado individualmente. Versión/revisor y selección pendientes. |

FREQ-02 ya tiene integración histórica en `56dc55a`/PR #25 y el arranque actual crea frecuencias. ROUTE-SHEETS-02 está presente en `0b4041e`/PR #33 y compone hojas; esto corrige el pendiente de integración de las filas históricas, sin inventar cierre humano ni nueva prueba. Sigue ausente la inyección productiva de bookingQueries. Las nuevas reglas requieren implementación posterior; no se marca el sistema listo para el 4 de noviembre.

Prioridades propuestas: contratos de programación/viaje y tarifario → inventario VIP/accesible → reserva persistida/correcciones/efectivo → boleto/correo/acceso → pantallas y prueba completa Docker. Mantener tareas pequeñas y confirmar contratos/revisores. Wallet y rol Chofer/Controlador fuera de primera entrega. No reclasificar funcionalidad faltante como defecto inducido.

Verificación de esta tarea: diff documental revisado, `git diff --check` aprobado y 130 referencias locales comprobadas sin destinos inexistentes (excluidos enlaces externos y anclas). Solo Markdown: 26 archivos existentes modificados y tres nuevos. No se ejecutan lint/Jest/arranque, sin código ni configuración ejecutable; las suites históricas no validan los nuevos contratos. Git avisa de normalización CRLF→LF en tres documentos; no son fallos funcionales. El intento inicial de edición con Python no se ejecutó por el alias de Windows inaccesible; la actualización se realizó con herramientas de texto y PowerShell.

## Alcance y frescura de esta fotografía

- **Fecha de comprobación:** 2 de noviembre de 2026, America/Guayaquil; conciliación y nueva verificación local de Pagos para preparar revisión. Las otras áreas conservan sus fechas y evidencia histórica.
- **Base remota consultada:** `develop` en `3d053a4`, comprobada mediante el plugin de GitHub tras integrar PR #45. PR #46 permanece abierta, con conformidad documental APPROVED de Shirley sobre `ad74d25`. No se incorporó esa base ni cambió la rama local de PAGOS-02. Las consultas de `8fdf7e4` y limitaciones del 1 de noviembre conservan alcance histórico.
- **Cambio local actual:** PAGOS-02 y ajuste coordinado de contrato PAGOS-01 en `feature/PAGOS-02-aprobar-comprobante`, HEAD `4e6bbf7`, con base común `518c46b`. Trabajo previo conservado; se añadió adaptador consumidor de lectura no conectado y 74 pruebas, además de las 14 HTTP anteriores. Nueva ejecución completa: 45 suites/668 unitarias y 14 suites/134 integraciones aprobadas (802 total). Lint y formato propio (32 JS) aprobados; `format:check` global falla en 48 archivos ajenos. Base temporal retirada. Arranque real anterior conserva su fecha; no cambió composición productiva. Rutas anteriores con Reservas simulado, sin venta real ni combinación con develop actual. [Evidencia actual](evidence/PAGOS-02/2026-11-02-adaptador-lector.md).
- **PAGOS-01:** el merge commit `f26415d` integra PAGOS-01 en la referencia local `origin/develop`; las pruebas registradas son de la rama de origen, no una repetición posterior al merge.
- **Alcance de esta actualización:** diseño seleccionado en PR #46 y aprobación documental de Shirley comprobados; §12 del [contrato local](pagos-reservas-find-for-payment.md) reemplaza sus preguntas genéricas anteriores. La solicitud de continuar autorizó el adaptador acotado de PAGOS-02 §17: tres archivos nuevos, sin modificar casos de uso/controladores/composición. [Descripción detallada de PR](evidence/PAGOS-02/descripcion-pr.md) con alcance, resultados, revisores y pendientes. El proveedor y la conexión real siguen pendientes; sin publicación ni integración de PAGOS-02.
- **Fuentes:** árbol/reglas remotas de la base consultada, specs locales de Pagos, mensajes humanos de Leslie/Pablo y los dos adjuntos completos de Leslie, posteriores a su HEAD reportado `c7ceed9` y todavía sin publicación. No se certifica código privado ni implementación por recibir borradores. Distribución de referencia en [equipo-y-acuerdos.md](equipo-y-acuerdos.md).

Este archivo orienta; la spec es la fuente del alcance y business-rules.md la de reglas funcionales. Si el código y la spec difieren, mostrar ambas evidencias y pedir resolver el conflicto, sin inventar acuerdos.

## Estados y actualización

Flujo de tareas con spec: **Borrador → Aprobada → En desarrollo → En revisión → Integrada → Cerrada**. Si está bloqueada, conservar su estado y añadir motivo, personas que pueden resolverlo y próxima acción independiente. **Propuesta sin spec** se usa solo para candidatos del desglose, no equivale a Aprobada.

Integrada exige evidencia del commit en develop; Cerrada requiere además revisión humana y verificación del comportamiento acordado. La presencia de archivos no prueba que funcione el recorrido completo. Las specs antiguas pueden conservar estados históricos; esta fotografía indica lo que se pudo contrastar.

Antes de orientar a alguien:
1. Consultar rama, cambios locales, spec y este registro. Actualizar origin/develop mediante fetch si está permitido y hay conexión, sin cambiar a develop ni sobrescribir trabajo.
2. Comparar la referencia nueva con la base indicada y revisar los cambios pertinentes. Si no se puede actualizar, declarar la fecha/commit conocido y la incertidumbre.
3. Comprobar si la tarea ya está en una rama o PR accesible antes de recomendar rehacerla. No afirmar que una rama local está publicada, aprobada o integrada.
4. Actualizar solo filas propias de la tarea, evidencia y dependencias afectadas, conservando el trabajo de otros. Cada autor propone la actualización en su PR; quien integra coordina el estado posterior. Resolver conflictos comprobando evidencia, no eligiendo el estado más avanzado.

## Trabajo observado

| Spec / área | Responsable de referencia | Estado observado en la base | Evidencia y próxima comprobación |
|---|---|---|---|
| [INFRA-01](specs/INFRA-01.md) | Pablo | Código integrado | Backend, migraciones, Compose, lint y Jest; verificar entorno de cada integrante |
| [AUTH-01](specs/AUTH-01.md), [AUTH-02](specs/AUTH-02.md), [AUTH-03](specs/AUTH-03.md), [AUTH-04](specs/AUTH-04.md) | Pablo | Código integrado | Login, autorización, logout y registro; algunas specs todavía indican revisión/integración pendientes; confirmar cierre humano |
| [TENANTS-01](specs/TENANTS-01.md), [AUTH-FK-01](specs/AUTH-FK-01.md), [AUTH-05](specs/AUTH-05.md) | Pablo | Código integrado | Cooperativas, integridad y administrador principal; no implica pantallas ni provisión del primer SYSTEM_ADMIN |
| AUTH-BOOTSTRAP-01 | Pablo | [PR #52](https://github.com/Pato77232/ProyectoBusesUTA/pull/52) publicada contra `develop`; Shirley solicitada para revisión | Rama `feature/AUTH-BOOTSTRAP-01-base-actual` sobre base `1dcbd6d` conserva la corrección `9b65e9f`; lint aprobado, 1249 unitarias + 352 integraciones PostgreSQL aprobadas. Formato global falla en 17 archivos preexistentes. Pruebas tras combinar con `develop`, revisión humana e integración pendientes. |
| [AUTH-06](specs/AUTH-06.md) | Pablo | [PR #53](https://github.com/Pato77232/ProyectoBusesUTA/pull/53) publicada contra `develop`; Shirley solicitada para revisión | Rama `feature/AUTH-06-crear-oficinista` sobre base `1dcbd6d`: lint y formato propio aprobados; 1235 unitarias + 355 integraciones PostgreSQL aprobadas; arranque real health 200 y alta anónima 401. Formato global falla en 17 archivos preexistentes. Pruebas tras combinar con `develop`, revisión humana e integración pendientes. |
| [FLEET-01](specs/FLEET-01.md) | Edwin | Código integrado, PR #10 | Crear/listar grupos; catálogo y alta disponibles mediante FLEET-03/FLEET-02 |
| [FLEET-02](specs/FLEET-02.md) | Edwin | Alta integrada por PR #27 en 4f34748; corrección de fotos integrada por PR #28 en b1e6720 | PR #27 aprobada por David. Develop comprobado el 1 de noviembre en b1e6720; suite real con FLEET-04: 786 unitarias y 239 integraciones aprobadas (1025), sin montaje correctivo |
| [FLEET-03](specs/FLEET-03.md) | Edwin | Código integrado, PR #26 | Tres plantillas con asientos normales; VIP y silla de ruedas de RN-12 requieren otra tarea. Las claves del catálogo no sustituyen UUID de asientos por bus |
| [FREQ-01](specs/FREQ-01.md) | David | Código funcional integrado; conexión al arranque desarrollada en FREQ-02, pendiente de integrar en `develop` | La responsabilidad se actualizó por confirmación de David. El commit local `7026418` conecta el módulo al servidor; lint y pruebas pasan en esta rama. No atribuir este cambio local a `develop`. |
| [FREQ-02](specs/FREQ-02.md) | David | En desarrollo en `feature/FREQ-02-arranque-frecuencias` | `npm test`: 42 suites/566 unitarias y 13 suites/116 de integración; lint y arranque real aprobados. `GET /api/v1/frequencies` sin credenciales responde 401 desde el servidor. Chequeo global de formato señala 48 archivos no modificados; archivos cambiados pasan Prettier individualmente. |
| [ROUTE-SHEETS-01](specs/ROUTE-SHEETS-01.md) | David, según distribución; confirmar autor/responsable | Código integrado, PR #13; integración operativa pendiente | app.js admite routeSheets, pero server.js no lo instancia; la composición necesita contratos con fleet/frequencies/bookings |
| FLEET-05 | Edwin, según distribución; por confirmar | T1 local en otro worktree, commit 00085d5; sin PR ni rama remota observada | feature/FLEET-05-pantalla-registro-buses: formulario sin conexión a API, según su spec en esa rama. T2/transporte y proxy requieren acuerdo con Pablo; login y política de sesión/CSRF pendientes. Evidencias históricas allí: 41 pruebas y 8 comprobaciones de pantalla; no reejecutadas en esta consulta |
| [FLEET-04](specs/FLEET-04.md) | Edwin | En revisión, PR #29 | T1 3ddfc26 y T2 782c4b0 publicados sobre b1e6720. Lint y 786 unitarias + 239 integraciones aprobadas (1025), formato propio correcto; 20 archivos previos pendientes. Contrato confirmado por David según Edwin; revisión humana de código e integración pendientes |
| [ROUTE-SHEETS-02](specs/ROUTE-SHEETS-02.md) | David | Integrada en PR #33/0b4041e; proveedor productivo de reservas pendiente | Se conserva el historial de pruebas de su spec. Al verificar AUTH-WEB-01 sobre esta base: lint y 801 unitarias + 239 integraciones aprobados, arranque real con PostgreSQL y login aprobados. Esto no certifica todos los recorridos de hojas de ruta; BOOK-03 sigue pendiente. |
| [INFRA-02](specs/INFRA-02.md), [INFRA-03](specs/INFRA-03.md) | Shirley; revisor indicado Pablo | Cambios presentes; cierre documental pendiente | cross-env y .gitattributes presentes, lock actualizado en historial; no implica aprobación humana ni validación Windows actual |
| [INFRA-04](specs/INFRA-04.md) | Pablo; revisora propuesta Shirley | Integrada: su código documental está contenido en c89b1b9 | La presencia en develop está comprobada; no se inventa evidencia de revisión humana/cierre |
| [FRONT-01](specs/FRONT-01.md) | Pablo | T3c/T3d integradas; T4 pendiente | PR #32 aprobada por David22x e integrada en d0a5f8d. Login funcional se verifica aparte mediante AUTH-WEB-01; no implica cierre de toda la base frontend. |
| [FRONT-02](specs/FRONT-02.md) | Edwin | En desarrollo; local sin commit | Rama `feature/FRONT-02-cierre-flujo-web` desde `develop` 162c80b. T1–T16 implementadas (T9: redirección por rol al iniciar sesión; T10: panel «Mi cuenta» del cliente; T11: cabecera según la sesión; T12: «Cerrar sesión» en las páginas del personal; T13: estados rechazada y vencida en la pantalla del cliente; T14: botones y cabeceras del personal; T15: botones de las pantallas de cuenta; T16: mensajes de traslado en hojas de ruta); backend 2196 unitarias y 735 de integración, frontend 454, lint en verde; flujo búsqueda → asiento numerado → acreditación → reserva → comprobante → aprobación → boleto QR verificado en Docker el 10 de noviembre de 2026. Pendiente: revisión de Leslie y Shirley, fixtures manuales de BOOK-03 y commits. |
| [BOLETOS-03](specs/BOLETOS-03.md) | Edwin | En desarrollo; local sin commit | En `feature/FRONT-02-cierre-flujo-web`. T1–T3: pase de Google Wallet, firma RS256, configuración por variables, rutas y botón en «Mis boletos». Backend con 18 unitarias y 4 de integración nuevas (suite completa 2214 unitarias y 739 de integración, lint y formato en verde); frontend 459. Verificado en Docker deshabilitado y con una clave local de prueba. Pendiente: T0 (cuenta de emisor), T4 (Android), `passengerNames`, logo y botón oficial, revisión humana y commits. |
| [BOOK-CAJA-02](specs/BOOK-CAJA-02.md) | Edwin (solicitante); revisión propuesta a Leslie, Shirley y Pablo | En desarrollo; local sin commit | Venta en boletería sin cuenta del comprador, opción A (sin autocompletado) elegida por Edwin el 11 de noviembre de 2026. Migración nueva, rutas `/api/v1/counter`, boletos de boletería y pantalla «Vender en boletería». Backend: 10 unitarias y 9 de integración nuevas (suite completa 2224 y 748 en verde); frontend 468. Verificado en Docker con venta, cobro y boleto QR. Pendiente: revisión humana (cambia BOOK-CAJA-01, decisión 1, y guarda el recibo en Reservas en lugar de Pagos) y commits. |
| [SEARCH-02](specs/SEARCH-02.md) | Edwin (solicitante); revisión propuesta a David | En desarrollo; local sin commit | Próximas salidas sin escribir origen, destino y fecha: lista por día en «Buscar viajes» y tabla diaria de la cooperativa en boletería. API `/api/v1/trips/upcoming` (7 días, 50 resultados) sin cambiar SEARCH-01 ni migraciones. Backend 2232 y 749 en verde; frontend 478. Verificado en Docker y a 375 px. Pendiente: revisión de David y commits. |
| [ACADEMICA-02](specs/ACADEMICA-02.md) | Edwin (CRF-000068, issue #160); hotfix de Shirley; revisión de Leslie | Implementada en `hotfix/CRF-000068-corregir-filtro-publicados` (revert `5b57950`); sin merge a `main` | Hotfix basado en `feature/CRF-000068-simulacro-busqueda` (`46c5370`): revierte DI-SEARCH-01 (`77d5dd4b3436b9f1c2626c847778bc124d0b7f1d`) y restaura `PUBLISHED`. QA efímero: `trip-queries` 8/8; compra comercial 10/10; confirmación de venta HTTP 4/4; lint, formato y 2.237 unitarias en verde. Verificación ampliada el 01/12/2026 en `83cfca1` (ACADEMICA-02 §7.1, [evidencia](evidence/CRF-000068/)): lint, formato, 2.237 unitarias y 750/750 de integración con base limpia; los fallos de §7 son previos a `main` (orden de suites y márgenes de tiempo), reproducidos sin modificar pruebas; capturas antes (503) y después (200); compra completa hasta el boleto QR. Integración en `develop` preparada en `hotfix/CRF-000068-integrar-develop` (02/12/2026): `develop` no tenía los commits de versión de `main` (0.1.1, 0.2.0, 0.2.1); en los 16 conflictos se conservó `develop`, que ya contiene esos cambios en versión más reciente, y el resultado solo agrega la versión 0.2.2, CHANGELOG, documentación y evidencia de A-06. Pendiente: revisión del CCC, fusión del PR #171, tag `v0.2.2` sobre el commit de fusión y fusión de la integración en `develop`. |
| [FLEET-11](specs/FLEET-11.md) | Edwin (CRF-000001, issue #123); prueba y revisión de Pablo | En desarrollo en `feature/CRF-000001-estado-buses`; sin commit | Estado activo o inactivo de los buses: migración `buses.status`, `PATCH /api/v1/buses/:busId/status`, estado en la flota con confirmación, y route-sheets que solo ofrece y acepta buses activos (409 `BUS_INACTIVE`). Hojas publicadas, viajes y boletos se conservan. Backend: lint y formato limpios, 2257 unitarias y 760 de integración en verde; frontend 489. Cuatro pruebas existentes ajustadas al contrato nuevo y marcadas (ver spec §9). Pendiente: pruebas de Pablo y commits. |
| [TENANTS-02](specs/TENANTS-02.md) | Edwin (CRF-000012, issue #134); prueba y revisión de Pablo | En correcciones (ronda 2) en `feature/CRF-000012-alta-cooperativa`, PR #165 | Alta conjunta de cooperativa y administrador en una transacción (`POST /api/v1/cooperatives` con `{ cooperative, admin }`); se retira el alta aislada por decisión de Edwin. Pantalla en dos pasos con Siguiente y Volver. Backend: lint y formato limpios, 2276 unitarias y 763 de integración; frontend 495; recorrido en navegador verificado. Pruebas de TENANTS-01 adaptadas y marcadas. El smoke `test:admin` falla antes de este cambio (login redirige desde `c04e0d2`; ver spec §7). Ronda 1: Pablo aprobó los cuatro criterios y detectó un fallo de regresión dependiente del orden; David pidió correcciones. Ronda 2: resuelto (ver spec §8); suite completa en verde. Pendiente: decisión del CCC sobre el rollout hacia develop y nueva revisión. |
| [CRF-000022](specs/CRF-000022.md) | Edwin (CRF-000022, issue #144); prueba y revisión de Pablo | En desarrollo en `feature/CRF-000022-asientos-vip` (base `develop` `bd229df`); sin commit | Categoría de asiento al vender en la venta en línea y la boletería: franja con el color del tipo, leyenda de categorías y categoría del asiento elegido. Condición del CCC cumplida (C-07 cerrada). Frontend 546 y lint limpio; backend 2314 unitarias y 788 de integración tras corregir el aislamiento de `custom-seat-layout.http.test.js` (spec §7); recorrido en navegador aprobado en ambas pantallas a 1280 y 375 px. Pendiente: commits, prueba de Pablo y revisión. |
| [VALID-01](specs/VALID-01.md) | Edwin (CRF-000011, issue #133); prueba y revisión de Pablo | En desarrollo en `feature/CRF-000011-validar-formulario-interfaz-servidor` (base `develop` `94d5efd`); sin commit | Validaciones en interfaz y servidor para cooperativa (RUC con dígito verificador, teléfono celular/fijo, correo), cuentas (registro, administrador, oficinista), pasajeros (fechas reales y no futuras, responsable según edad al viajar) y buses; errores 400 con `error.field` y mensaje bajo el campo. Backend: lint y formato limpios, 2338 unitarias y 784 de integración; frontend 512 y lint limpio; recorrido en navegador verificado. Pendiente: commits, prueba de Pablo y revisión. |
| [BOOK-BENEF-02](specs/BOOK-BENEF-02.md) | Edwin (solicitante); aprobado por el equipo según Edwin; revisión de Leslie pendiente | En desarrollo; local sin commit | Fase 1 implementada: descuento por edad automático, revisión solo por discapacidad y validación de cédula (módulo 10) en reservas y boletería. Ocho pruebas de la regla anterior actualizadas y marcadas. Backend 2237 y 750 en verde; frontend 480. Verificado en Docker. Pendiente: aviso en el boleto, fases 2 y 3, y commits. |
| [AUTH-WEB-01](specs/AUTH-WEB-01.md) | Pablo; Shirley aprobó controlador/lint, pantalla por revisar | Controlador integrado en PR #42/8fdf7e4; pantalla verificada localmente, guardado atómico solicitado; sin PR | 2 de noviembre: rama feature/AUTH-WEB-01-pantalla-login, base 8fdf7e4. Lint/formato propio y 115 pruebas frontend aprobados; test:login con API/Docker real aprobado. Backend: lint y npm test completo aprobados (1068 unitarias + 275 integraciones); formato previo falla en 17 archivos. Spec sección 19; revisión humana de pantalla pendiente. |
| [FLEET-05](specs/FLEET-05.md) | Edwin | T1/T2 integradas; T3 en [PR #63](https://github.com/Pato77232/ProyectoBusesUTA/pull/63) para revisión, implementación ffc0798 y corrección 53df664 | Repetición de corrección: 227 pruebas frontend, lint y formato de los dos JS aprobados. Respuesta de alta no verificable se trata como incierta sin reintentos. Evidencia anterior: 9 comprobaciones Chrome y 3 de API real; no repetidas en esta actualización. CSS y smoke de portada con pendientes previos documentados. Falta revisión humana; listado/detalle fuera del alcance. |
| [FLEET-06](specs/FLEET-06.md) | Edwin | T1 en [PR #41](https://github.com/Pato77232/ProyectoBusesUTA/pull/41) en borrador; implementación 7d6353a sobre 1fb0ade | listByBus entrega todos los asientos con identidad propia, layoutSeatKey y offered; confirmación de Leslie pendiente. 21 pruebas específicas aprobadas. Global: 1066 unitarias aprobadas/2 fallidas; integración 274 aprobadas/1 timeout en user-cooperative-integrity. Versión por hoja, VIP y accesibilidad pendientes; detalles en la spec. |
| [FLEET-07](specs/FLEET-07.md) | Edwin | T1 preparada para revisión en [PR #44](https://github.com/Pato77232/ProyectoBusesUTA/pull/44); sin integración | 3 de noviembre: VIP no ofrecido confirmado por Edwin; migración VIP renumerada con autorización y SQL intacto; reversión independiente de la última migración. Integración Linux/PostgreSQL aislado 280/280, prueba con migración posterior 5/5 y upgrade desde develop aprobados. Unitarias globales 1074 aprobadas/2 fallidas de hojas de ruta; base conservada sin merge por decisión de Edwin. Leslie y revisión humana pendientes; T2 aparte. |
| [FLEET-09](specs/FLEET-09.md) | Edwin; David revisa | T1 en [PR #59](https://github.com/Pato77232/ProyectoBusesUTA/pull/59); conflictos con develop c95cc73 conciliados | Catálogo de 22 migraciones, Fleet renombrada a 1794080000000 sin cambiar SQL; conservadas comprobaciones de Pagos y actualización desde 21 migraciones. Node 24/PostgreSQL aislado: 1747 unitarias y 555 integraciones aprobadas; lint/formato propio aprobados, 17 avisos globales sin diferencias frente a develop. Revisión humana pendiente; timeouts históricos Windows no se declaran resueltos. No integrada ni aceptada. |
| [FLEET-10](specs/FLEET-10.md) | Solicitante; David propuesto como revisor | Implementación local en `feature/FLEET-10-inventario-admin-hotfix`, base `origin/develop` `5c48d22`; commits `aee5b92`, `e7f55f4`, `bb86d76`, `e25779c` | 11 unitarias dirigidas y 325 pruebas frontend aprobadas; lint frontend/backend completos y smoke de navegador con API simulada aprobados. Dos suites unitarias no cargan por módulos ausentes del worktree; integración PostgreSQL y revisión humana pendientes. Sin push. |
| [BOOK-10](specs/BOOK-10.md) | Responsable y revisores funcionales por confirmar | Borrador de contrato en `feature/BOOK-10-venta-accesible-develop`, base `origin/develop` `d7ea282`; sin aprobación ni implementación | Pendientes elegibilidad, capacidad/acompañante, precio/snapshot y compatibilidad Fleet/Route Sheets. FLEET-08 mantiene estos espacios con `offered: false`; no comenzar venta hasta acordar y aprobar la spec. | Consumidor de Leslie preparado por separado en [BOOK-10-consumidor-reservas](specs/BOOK-10-consumidor-reservas.md); requiere productor versionado y revisión funcional, no habilita venta real con el proveedor actual.
| [INTEG-01](specs/INTEG-01.md) | Edwin | T1 (cf285b3, 183d95b), T2 (44cd95b), T3 (3d3261f), T4 (3e6f4ef), T5 (70fcbd2, a0387dd) y T6a en ramas feature/INTEG-01-* encadenadas desde develop 64f39cd; T6b requiere decisión del equipo | T1 catálogo; T2 historial; T3 rechazo; T4 confirmador real; T5 canje de invitado; T6a creación comercial con readPurchaseTrip. 1925/1925 unitarias; integración 643/647. Quedan 4 fallos de carga autorizada 404. Acreditador real sin implementar (flujo pendiente por decisión de David). Hallazgo: server.js compone según _isMockFunction. Revisión humana pendiente. |
| search, bookings, payments y tickets | Según propuesta inferior | Sin implementación en la base examinada | Confirmar ramas de los responsables antes de crear tareas |
| [PAGOS-01](specs/PAGOS-01.md) | Shirley | Código integrado en `origin/develop` en `f26415d`; revisión/cierre humano no se infieren | El merge commit `f26415d` incorpora PAGOS-01 (`518c46b` como segundo padre). La evidencia de pruebas registrada corresponde a la rama de origen, no a una repetición posterior al merge. `bookings` sigue simulado conforme al alcance T4. |
| [PAGOS-02](specs/PAGOS-02.md) | Shirley; Pablo (@PabloToapanta) revisor aceptado; Leslie complementaria propuesta | En desarrollo; adaptador no conectado y pruebas verificadas, descripción detallada de PR sin publicación | Rama `feature/PAGOS-02-aprobar-comprobante`, base común `518c46b`; rutas con Reservas simulado. Nuevo adaptador de contrato con 74 casos; suite global 668 unitarias + 134 integraciones aprobadas (802). Lint/formato propio aprobados; formato global fallido en 48 ajenos. Conexión real, versiones/importe observado y combinación con develop pendientes. [Evidencia](evidence/PAGOS-02/2026-11-02-adaptador-lector.md). |
| [Lectura `findForPayment`](pagos-reservas-find-for-payment.md), anexo de PAGOS-01/02 y BOOK-07-L05 | Pablo seleccionó por delegación reportada; Leslie proveedor, Shirley consumidor | Diseño seleccionado en PR #46 con conformidad documental; adaptador consumidor acotado probado | proofWindowStartedAt explícito, contexto/códigos seleccionados y recepción persistida requerida. No repetir aceptación genérica del diseño. Adaptador nuevo no conectado; Leslie debe publicar persistencia/proveedor y sus pruebas. El lector anterior de las rutas aún no cambió; F11 y la matriz completa de proveedor siguen pendientes. |
| PAGOS-03, planificación S-03 | Shirley; Pablo aceptó revisar el incremento | Borrador existente en la referencia local `origin/feature/PAGOS-01-subir-comprobante`, commit `72887bd`; no está en la rama actual PAGOS-02 ni consta aprobación técnica | Rechazo justificado y liberación coordinada; falta concretar `releaseBooking` y recuperación entre módulos. No se crea una segunda spec con el mismo ID. |
| PAGOS-CORR-01, planificación S-03 | Shirley; Pablo aceptó revisar el incremento | Borrador local conciliado el 2 de noviembre, separado de la publicación PAGOS-02; no aprobado para implementar | PR #35 ya confirma 3/15 minutos; eventos técnicos, rondas, versionado/correo y efecto del vencimiento siguen pendientes. Leslie no aprobó cerrar edición/mantener revisión al vencer. Depende de S-02, L-05, PAGOS-01/02 y P-03. |
| PAGOS-CAJA-01, relacionada con S-04 | Shirley; Pablo aceptó revisar el incremento | Borrador local conciliado el 2 de noviembre, separado de la publicación PAGOS-02; no aprobado para implementar | PR #35 confirma efectivo mediante reserva y sin archivo de depósito. Plazo de caja, titularidad, abandono/cancelación, resultados e idempotencia siguen pendientes. Depende de P-02, L-03 y L-05. | Propuesta de Reservas actual: [BOOK-CAJA-01](specs/BOOK-CAJA-01.md), PR borrador por revisar; sin código de cobro.
| CI | Pablo | Sin workflow versionado en la base | Proponer una spec propia; no afirmar protecciones remotas sin consultarlas |

## Actualización parcial de reservas — 27 de octubre de 2026

Solo tareas de Leslie, contrastadas con origin/develop e96a277; las filas anteriores conservan su fotografía histórica.

| Spec / área | Estado comprobado | Evidencia y dependencia |
| --- | --- | --- |
| BOOK-02/04/05/06, incrementos del PR #15 | Integrados en e96a277 | GitHub confirma PR #15 fusionado. El dominio no incorpora por sí solo almacenamiento ni pantallas. |
| BOOK-07 T1 | PR #17 abierto, aprobado por Shirley | Contrato documental; no equivale a funciones ni pruebas de carrera implementadas. |
| BOOK-03 T1 | A y B implementadas localmente; revisión humana pendiente | BOOK-03-T1.md; 81 pruebas nuevas, 631 unitarias aprobadas. Integración sin base aislada disponible en esta sesión. Viajes y plantillas reales siguen sin proveedor público comprobado; no se sustituye por inventario ficticio. |
## Actualización parcial de reservas — 28 de octubre de 2026

Solo tareas de Leslie. Misma rama local feature/BOOK-03-resumen-creacion-dominio; se conserva la fotografía histórica anterior.

| Spec / área | Estado local | Evidencia y siguiente paso |
| --- | --- | --- |
| BOOK-03 T1 | Partes A/B implementadas localmente | ae5f29d y 7eb41ba; resumen y valor inicial de dominio, ahora comprobados también en la suite completa con base aislada. |
| BOOK-03 T2 | Persistencia y concurrencia verificadas localmente; revisión humana pendiente | BOOK-03-T2.md, ADR 0005 y 16 pruebas nuevas de PostgreSQL. Total de esta rama: 754 aprobadas. Faltan T3/T4 y proveedores reales antes de habilitar compra. |
| Contrato de viaje y plantilla | Seleccionado por Leslie según delegación transmitida de David/Edwin | TripCatalog.findBookableById y snapshot de BOOK-03-T1/T2; esto no implementa los adaptadores ni certifica su funcionamiento. |

Actualización de AUTH-BOOTSTRAP-01 (2 de noviembre): la [PR #52](https://github.com/Pato77232/ProyectoBusesUTA/pull/52) se concilió con `develop` `f5b9bde` sin marcadores de conflicto. La combinación temporal aprobó lint, 1315 unitarias y 385 integraciones PostgreSQL (1700); el formato global conserva 17 archivos ajenos. [Evidencia detallada](specs/AUTH-BOOTSTRAP-01.md#conciliación-de-la-pr-52-con-develop--2-de-noviembre-de-2026). Revisión humana e integración pendientes; la fila conserva el conteo histórico de la rama anterior.

## Próximos pasos por integrante

### Actualización de Fleet — 29 de octubre de 2026

- Base remota comprobada: `f26415d`. Las PR #10 y #22 de grupos/reversibilidad están integradas; la presencia en el historial no sustituye una verificación nueva de toda la base.
- Edwin solicitó continuar con buses y asientos. Se prepara [FLEET-02](specs/FLEET-02.md), **Borrador**, para registrar un bus, en `feature/FLEET-02-registro-buses`, sin implementación todavía.
- Edwin confirmó cooperativa única por bus, placa y número de unidad obligatorios y fotografías en carpeta local persistente mediante volumen Docker, con referencias en PostgreSQL: de 1 a 10 imágenes JPEG/PNG por bus, hasta 5 MB por archivo. Chasis significa VIN y se conserva obligatorio, confirmado por Edwin conforme a RN-10. Edwin confirmó placa y VIN únicos globalmente y número de unidad único por cooperativa (unidad 1 permitida en Loja y Santa con placa/VIN distintos), además de selección de plantilla existente al alta, antes de habilitar viajes; 36/42 asientos son ejemplos sin confirmar. Pendientes: formatos y normalización, clasificación/número de grupos, carga/entrega de fotografías y contrato real de plantillas. La propuesta de grupos por pisos/paradas difiere de RN-11; conservar la decisión pendiente. Consulta de buses y definición/consulta de asientos son incrementos posteriores; el contrato de identificadores necesita acuerdo con Leslie y David. Revisor propuesto David, sin confirmación registrada.
- Edwin aportó referencias de plantillas: un piso 2+2 (42 asientos en la imagen), dos pisos 2+2 (44 arriba y 16 abajo) y confirmó una variante de dos pisos 2+1: 34 arriba y 12 abajo, 46 en total, con individuales del lado de la escalera y espacios de servicios conservados. Confirmó numeración desde arriba, par 1–2 e individual 3, hacia atrás, continuando abajo (1–34 arriba, 35–46 abajo). Cada cooperativa configura la capacidad de cada bus; Edwin aceptó activar/desactivar posiciones de una base al alta siempre que se mantenga sencillo, sin editor libre ni renumeración. Cambios posteriores con viajes/reservas y contrato de identificadores/ocupación por viaje siguen pendientes de acuerdo. No hay implementación de plantillas.
- Edwin aceptó el modelo conceptual de asientos con identidad estable por bus y ocupación por viaje/tramo: reutilización entre viajes y tramos no superpuestos. Nombres de tablas y contrato compartido pendientes de contraste con Leslie y David; no se autorizan cambios a sus módulos.
- Revisión del 30 de octubre: Edwin mantiene la propuesta de coordinación preparada para Leslie y David, sin respuestas de ellos registradas. Fetch comprobó `origin/develop` en `1d9381d` (caché CSRF integrada en PR #24); la rama Fleet sigue sobre `f26415d` con documentación local sin commit. El remoto también modificó este registro: conservar ambas actualizaciones al integrar. El catálogo/consulta de plantillas requiere su spec propia como dependencia del alta; no hay código nuevo de Fleet ni pruebas de producto ejecutadas en esta revisión.
- Edwin confirmó el 30 de octubre solo asientos normales para las tres bases de FLEET-03; VIP y espacios para silla de ruedas quedan fuera del primer catálogo. RN-12 no se modifica ni se declara cubierta por completo; su alcance restante requiere una tarea posterior.
- [FLEET-03](specs/FLEET-03.md): Edwin aprobó el alcance y autorizó iniciar el 30 de octubre; **En desarrollo**, rama feature/FLEET-03-catalogo-plantillas sobre f26415d. Primer incremento: tres distribuciones, validación e inmutabilidad y 28 pruebas específicas aprobadas. La suite unitaria completa aprobó 592 pruebas con acceso HTTP local permitido; lint y formato de los archivos nuevos correctos, formato global fallido en 24 archivos existentes sin modificar. Caso de uso/endpoint, revisión técnica y acuerdos compartidos aún pendientes; no hay pantalla, cambios de reservas, migraciones ni integración. Edwin solicitó guardar y publicar los cambios el 30 de octubre; borrador de alta separado del incremento de catálogo en commits atómicos. Suite final con PostgreSQL 16.13 aislado: 592 unitarias y 116 de integración aprobadas (708 en total), con 28 pruebas específicas nuevas. Los intentos anteriores fallaron por restricciones HTTP y arranque de BD pendiente; la ejecución final aprobó sin cambios a pruebas anteriores. Evidencia en la spec.
- FLEET-03, continuación del 30 de octubre: PR #26 abierta en borrador por petición de Edwin. Catálogo de lectura completado con puerto, caso de uso, API pública y GET /api/v1/seat-layouts para COOPERATIVE_ADMIN, montado en app.js. Validación con arranque real y PostgreSQL aislado: 602 unitarias y 126 integraciones aprobadas, 728 totales. Lint/formato del incremento correctos; formato global pendiente en 24 archivos previos. Estado En revisión, no integrada; borrador para revisión humana, sin pantalla, alta de buses ni inventario de reservas. El contrato compartido con Leslie/David sigue pendiente.
- FLEET-02, 31 de octubre: Edwin aprobó el contrato y autorizó comenzar; En desarrollo, T1 local en feature/FLEET-02-contrato-alta sobre d1d3542. Normalización/validación de metadatos, grupo y copia/configuración de asientos en dominio, con 93 pruebas nuevas dirigidas aprobadas. Lint/formato nuevo correctos; formato global pendiente en 24 archivos previos. Origin/develop comprobado 56dc55a, PR #26 todavía abierta; sin merge/rebase, cambios a esa PR, commits ni push. T2–T4 (persistencia, fotos, HTTP) pendientes; Suite: 695 unitarias aprobadas; integración inicial 123 aprobadas/3 timeouts, repetición en base limpia 125 aprobadas/1 timeout de migraciones generales (database.test.js), sin cambiar pruebas ni su límite de 20 s. La integración sigue fallida; evidencia en FLEET-02.
- Verificación adicional T1 antes del commit autorizado por Edwin: npm test en Docker Node 24.21.0 + PostgreSQL 16.13, fuente de solo lectura y dependencias del lock en volumen temporal, aprobó 695 unitarias y 126 integraciones (821 total), sin cambiar timeout ni pruebas. La prueba general de migraciones tardó 5,105 s; fallos anteriores de Windows conservados en spec. Formato global sigue pendiente en 24 archivos previos.
- No se ha enviado ningún mensaje a otros integrantes ni se presupone su aprobación. Las filas históricas siguientes conservan su fecha y alcance; el registro de buses ya tiene borrador de spec, pero no está aprobado para implementar.
- FLEET-02, continuación documental del 30 de octubre: Edwin confirmó un grupo operativo por bus dentro de su cooperativa y marca de carrocería/color como texto libre obligatorio, sin catálogos nuevos. Contrato preparado en feature/FLEET-02-contrato-alta sobre d1d3542 para no modificar la PR #26, ya lista para revisión humana. Faltan formatos/normalización de identificadores y detalles de carga/consistencia de fotos; sigue Borrador, sin implementación del alta ni publicación de esta continuación.
- Edwin precisó placa de tres letras y cuatro dígitos para el alta de buses: guardar/comparar TBM2213 y presentar TBM-2213. Contrato de normalización/duplicados registrado en FLEET-02, sin consulta ANT. Formato de VIN y número de unidad aún pendientes; no hay implementación nueva.
- Edwin confirmó también VIN en mayúsculas y sin espacios exteriores y unidad entera positiva (01 y 1 son la misma identidad dentro de una cooperativa). Quedan definidos los identificadores y ámbitos de unicidad; falta cerrar el contrato técnico de carga de fotografías/alta y su consistencia. No se añaden validaciones externas ni patrón/longitud de VIN no acordados; FLEET-02 sigue en preparación, sin implementación de alta.
- FLEET-02: por petición de Edwin se completó el contrato técnico en feature/FLEET-02-contrato-alta (data/photos multipart, campos, snapshot/UUID de asientos, 5 000 000 bytes por imagen, almacenamiento persistente separado, errores, compensación y COMMIT incierto, plan T1–T4). Edwin confirmó exigir al menos un asiento ofrecido al alta; contrato técnico listo para revisión/aprobación de implementación. No implica código implementado ni tarea cerrada; sin dependencias instaladas, commits/push ni pruebas de producto de esta continuación.

Orden recomendado para discutir con el equipo. Cada fila es **Propuesta sin spec**, salvo la referencia a una tarea existente. Confirmar asignación y disponibilidad; las prioridades no son fechas comprometidas. Las pantallas se separan cuando su contrato está listo.

| Integrante | Orden y tarea pequeña propuesta | Dependencia / primer paso |
|---|---|---|
| Pablo | 1. Registrar la revisión/cierre de INFRA-04 cuando exista evidencia humana | Su contenido ya está en develop; no repetir implementación ni autoaprobar |
| Pablo | 2. Atender revisión de AUTH-BOOTSTRAP-01 | [PR #52](https://github.com/Pato77232/ProyectoBusesUTA/pull/52) lista y Shirley solicitada; comprobar la combinación y repetir pruebas antes de integrar. |
| Pablo | 3. Completar AUTH-WEB-01 y su revisión por incrementos | T3d integrada. Conexión de login local; cerrar evidencia y preparar entregas pequeñas. Navegación pendiente; coordinación Fleet en f5a6fbe, sin aceptación inferida de multipart/proxy. |
| Pablo | 4. Atender revisión de AUTH-06 | [PR #53](https://github.com/Pato77232/ProyectoBusesUTA/pull/53) lista y Shirley solicitada; comprobar la combinación y repetir pruebas antes de integrar. No inferir aprobación por la ejecución local. |
| Pablo | 5. Preparar CI y luego pantallas de acceso/cooperativas, una por tarea | Specs separadas; CI depende del entorno de integración, pantallas de la base frontend |
| Edwin | 1. Registrar un bus con los datos RN-10 | Spec y acuerdo de fotografías/almacenamiento; grupo de buses existente |
| Edwin | 2. Consultar buses de la cooperativa | Contrato público requerido por hojas de ruta; coordinar con David |
| Edwin | 3. Definir y consultar plantilla de asientos, en tareas separadas | Acordar identificadores, pisos y tipos con Leslie; RN-12 |
| Edwin | 4. Pantalla de registro y luego consulta de buses | Contratos anteriores y base frontend |
| David | 1. Preparar revisión humana de [FREQ-02](specs/FREQ-02.md) | Registrar la sección 2; confirmar revisora y conservar pendiente la integración en `develop` hasta que haya evidencia |
| David | 2. Resolver preguntas abiertas de [ROUTE-SHEETS-02](specs/ROUTE-SHEETS-02.md) y confirmar alcance | Fleet ya expone `busQueries` en `develop`; acordar con Pablo las consultas públicas de frecuencias y con Leslie la consulta de pasajeros; mantener búsqueda fuera de alcance hasta confirmarla |
| David | 3. Exponer consulta de viajes por fecha | Acordar Trip, ventana de compra y fuente del bus con búsqueda/reservas |
| David | 4. Pantalla de creación de frecuencia y luego listado/estado | Backend conectado y base frontend; specs separadas |
| David | 5. Pantalla de hoja de ruta manual | Contratos y pruebas de integración operativa resueltos |
| Leslie | 1. Acordar disponibilidad e identidad del asiento por viaje | Edwin y David; definir contrato antes de implementar consulta |
| Leslie | 2. Registrar pasajeros y calcular descuentos, en tareas separadas | Resolver porcentajes, edades y validación de cédula de RN-43 con el equipo |
| Leslie | 3. Reservar asientos con control de concurrencia | Viaje/asiento definidos; prueba de dos reservas simultáneas RN-40 |
| Leslie | 4. Expirar reservas y luego pantalla de selección | Acordar plazo/comprobante con Shirley; RN-50/51; base frontend para pantalla |
| Shirley | 1. Preparar revisión del PAGOS-02 local y coordinar disponibilidad del proveedor con Leslie | Diseño seleccionado en PR #46; aprobación documental comprobada y adaptador consumidor probado. No repetir aceptación genérica. Pablo revisa el código; Leslie aporta proveedor/persistencia y compatibilidad. Separar documentación de correcciones/caja al preparar publicación |
| Shirley | 2. Preparar conexión de carga/listado con lectura real tras aprobar contrato y proveedor | PAGOS-01 ya tiene carga y PAGOS-02 bandeja local; no rehacerlas. Falta API productiva de Reservas y migración explícita de los dos consumidores al contexto autorizado |
| Shirley | 3. Completar PAGOS-02 y resolver dependencias S-02/L-05/P-03; revisar con Leslie PAGOS-CORR-01, PAGOS-03 y PAGOS-CAJA-01 | La aprobación y bandeja existentes no se rehacen. Corrección, rechazo y caja tienen alcances separados; confirmar reglas y contratos antes de implementar |
| Shirley | 4. Emitir boleto QR y luego consultar historial, en tareas separadas | Aprobación, asiento vendido e identidad cliente/invitado acordados |
| Shirley | 5. Pantallas de comprobante y bandeja, una por tarea | Endpoints y base frontend |

Búsqueda consolidada todavía requiere asignación confirmada. La propuesta original permite apoyo de Pablo en búsqueda y Edwin en historial solo cuando terminen sus primeras tareas; no es una reasignación aprobada. No desatenderla por no tener responsable: acordarlo junto con el contrato de viajes.

## Acuerdos que desbloquean trabajo

| Tema | Participantes propuestos | Evidencia que falta |
|---|---|---|
| Buses/grupos/frecuencias para hojas de ruta | Edwin, David y Pablo para composición | Contratos públicos concretos y prueba del arranque real |
| Precio y ciclos | David, Leslie y responsable de búsqueda por confirmar | FREQ-01 decide precio por tramo, pero business-rules.md aún lo pregunta; ROUTE-SHEETS-01 agrega ciclos/ventana; reconciliar fuentes sin inventar otra regla |
| Descuentos y cédula | Leslie y equipo | Porcentajes, edades y forma de validación aprobados |
| Lectura, plazo y comprobante | Leslie y Shirley; Pablo para Auth | Revisar contrato concreto de lectura; luego recepción/versiones, importe validado y recuperación. Plazos 3/15 conocidos; eventos, rondas y vencimiento de corrección pendientes |
| Invitado, tarjeta y caja | Leslie, Shirley y Pablo para Auth/correo | Invitado requiere contexto de compra de Auth; tarjeta/métodos concretos pendientes. Efectivo mediante reserva ya confirmado; concretar plazo, abandono, cancelación e idempotencia de caja |
| Frontend compartido | Pablo y autores de pantallas | Contratos de navegación, origen, mensajes y criterios de usabilidad |

Usar [equipo-y-acuerdos.md](equipo-y-acuerdos.md) para preparar la consulta y registrar la respuesta humana. Los defectos inducidos siguen sin definición concreta en el protocolo; no introducirlos por iniciativa propia.

## Evidencia de calidad

Resultados actuales de INFRA-04 se registran en su [spec](specs/INFRA-04.md). No confundir evidencia histórica de otras specs con una ejecución actual. Los fallos preexistentes se reportan sin corregirlos de paso ni declarar la entrega lista.

## Actualización parcial de reservas — 29 de octubre de 2026

Solo tareas de Leslie. origin/develop consultado en e556e59, aún no incorporado a esta rama.

| Spec / área | Estado comprobado | Evidencia y siguiente paso |
| --- | --- | --- |
| BOOK-03 T3 A | Caso de uso de resumen implementado localmente | BOOK-03-T3.md; 32 pruebas nuevas y 663 unitarias aprobadas, lint aprobado. Falta B, integración del incremento y T4. No abrir PR por este commit. |
| BOOK-07 T1 | PR #17 cerrado sin merge | Contrato conservado en 292617b. Leslie decide recuperarlo con la implementación de pagos/expiración en una entrega funcional, sin rehacerlo ni abrir otro PR solo documental. |

| BOOK-03 T3 B | Creación transaccional implementada y verificada localmente | BOOK-03-T3.md; 30 unitarias nuevas y siete de PostgreSQL. Suite completa: 693 unitarias + 130 integración = 823 aprobadas. No hay endpoints ni proveedores reales compuestos; revisión humana pendiente. |
| Entrega funcional de reservas | En preparación, sin PR nuevo | Leslie solicita un PR por funcionalidad hacia develop, con varios commits, specs y pruebas. Faltan T4, proveedores reales y recuperación segura de creación incierta; no se publica cada paso. |

## Actualización parcial de reservas — recuperación de creación, 29 de octubre de 2026

Solo tareas de Leslie. Misma rama local feature/BOOK-03-resumen-creacion-dominio. origin/develop consultado en f26415d, todavía no incorporado.

| Spec / área | Estado comprobado | Evidencia y siguiente paso |
| --- | --- | --- |
| BOOK-03 T3 R | Recuperación idempotente implementada localmente; revisión humana pendiente | BOOK-03-T3-R.md; 53 pruebas nuevas. npm test completo: 725 unitarias y 151 de integración, 876 aprobadas. Misma clave/dueño/datos recupera ID, total y plazo; otros datos dan conflicto. |
| Entrega funcional BOOK-03 | En preparación, sin PR nuevo | Continúan pendientes T4, proveedores reales y actualización con develop. Se conserva un único PR futuro de funcionalidad hacia develop, con especificaciones, código, pruebas y varios commits. |

## Actualización parcial de reservas — API protegida, 29 de octubre de 2026

Solo tareas de Leslie. Misma rama local feature/BOOK-03-resumen-creacion-dominio, actualizada desde develop f26415d mediante 8df558a; sin integrar la entrega hacia develop.

| Spec / área | Estado comprobado | Evidencia y siguiente paso |
| --- | --- | --- |
| BOOK-03 T4 A | API montada y verificada localmente; revisión humana pendiente | BOOK-03-T4.md y reservas-api.md; 27 unitarias nuevas y 25 HTTP. Suite conjunta: 766 unitarias + 185 integración = 951 aprobadas; arranque real comprobado. |
| Catálogo/acreditación | Aún no compuestos con proveedores reales | Rutas nuevas responden 503 sin datos simulados; reintentos de reservas existentes conservan recuperación con sesión válida. No se afirma compra operativa. |
| Entrega funcional BOOK-03 | En preparación, sin PR nuevo | Falta T4 B (pantalla), proveedores reales y revisión humana. Mantener un solo PR funcional hacia develop con todos sus commits/specs/pruebas. |

## Actualización parcial de reservas — recuperación de pantalla, 29 de octubre de 2026

| Spec / área de Leslie | Estado local | Evidencia |
| --- | --- | --- |
| BOOK-03 T4 B, parte A | Consulta del resultado implementada; revisión humana pendiente | GET propio por clave y dueño; siete unitarias y tres HTTP nuevas. Suite completa: 773 unitarias + 188 integración = 961 aprobadas. Pantalla B aún en implementación, sin afirmar QA visual. |

## Actualización parcial de reservas — pantalla, 29 de octubre de 2026

| Spec / área de Leslie | Estado comprobado | Evidencia y dependencia |
| --- | --- | --- |
| BOOK-03 T4 B, pantalla | Implementada y verificada localmente; revisión humana pendiente | 45 pruebas frontend, lint/formato, Chrome con API/PostgreSQL reales, contenedor y portada aprobados. Selección/pasajeros/resumen/aceptación/recuperación. Guía reservas-pantalla.md. |
| BOOK-03 T4 B, lectura de resultado | Implementada en 7a57e1c | Suite backend completa: 773 unitarias + 188 integración = 961 aprobadas. Consulta solo propio comprador, sin reactivar ni prorrogar. |
| Integración de compra real | Pendiente | Catálogo de viajes/plantillas, acreditación/revisión asistida y entrada desde búsqueda/login. Sin proveedores el servidor da 503; no hay datos simulados de producción. |
| Revisión de entrega | Pendiente | Un solo PR futuro de funcionalidad hacia develop, con specs/código/pruebas y commits por tarea. QA con datos ficticios no equivale a aprobación humana ni compra de producción. |

## Actualización parcial de reservas — acceso de cliente, 29 de octubre de 2026

| Spec / área de Leslie | Estado comprobado | Evidencia y siguiente paso |
| --- | --- | --- |
| BOOK-03 T4 C | Acceso real integrado en pantalla; revisión humana pendiente | 54 pruebas frontend, lint/formato, Chrome con argon2/JWT/cookies/CSRF/PostgreSQL reales y contenedor aprobado. No se modificaron módulos internos de auth. |
| Recuperación de sesión | Implementada localmente | Sesión revocada retira datos privados, conserva clave y nuevo acceso recupera mismo ID/plazo por GET, sin otro POST. |
| Activación de compra real | Pendiente | origin/develop sigue en f26415d al consultar; no hay catálogo/plantilla real disponible en ramas revisadas. Faltan esos proveedores, acreditación/revisión asistida y entrada desde búsqueda. |

## Planificación de reservas L-01 a L-06 — 1 de noviembre de 2026

Comprobación de esta sesión: rama original feature/BOOK-03-resumen-creacion-dominio en c7ceed9, limpia al comenzar. Fetch actualizado: origin/develop b60201e, sin integrar. Se verificaron PR #25/#26/#27/#29/#33/#35 integrados y #31 abierto. Fleet ya tiene registro/consultas de buses y catálogo; hojas y frecuencias ya se componen en develop. Las filas históricas que los presentan pendientes no describen esta base actual. Sigue pendiente el catálogo público de viaje comercializable con política/inventario congelados.

| Planificación de Leslie | Spec / estado | Evidencia y próxima condición |
| --- | --- | --- |
| L-01, cotización | [BOOK-05-L01](specs/BOOK-05-L01.md), Borrador | Leslie confirma mayor beneficio sin acumular en este chat. Acreditación, límites/precisión, congelación y desglose pendientes. 50 % fijo y suma obligatoria no son autoridad nueva. |
| L-02, disponibilidad | [BOOK-02-L02](specs/BOOK-02-L02.md), Borrador | Reutilizar T2a; falta proveedor de viaje real/versionado, no recrear buses. HTTP/pantalla locales no acreditan integración real. |
| L-03, persistencia | [BOOK-03-L03](specs/BOOK-03-L03.md), Borrador | Transacción, ocupaciones e idempotencia existen localmente; falta relación hoja/asignación y política nueva. Invitado pendiente de contrato propio. |
| L-04, expiración | [BOOK-06-L04](specs/BOOK-06-L04.md), Borrador | Coordinar recepción, expiración durable y recuperación. No decidir consecuencia por vencer corrección de 15 minutos. |
| L-05, API pública | [BOOK-07-L05](specs/BOOK-07-L05.md), Borrador | Consultas booleanas de David documentadas en ROUTE-SHEETS-02 según su reporte; implementación real pendiente. Firmas y autorización de pagos requieren cierre con Shirley. |
| L-06, pantallas | [BOOK-08-L06](specs/BOOK-08-L06.md), Borrador | Reutilizar pantalla/acceso locales; DESIGN.md aplicado como requisito del borrador. Datos reales, contactos, acreditación e invitado pendientes. |

[Plan, referencias remotas y puertas de implementación](reservas-plan-primera-entrega.md). No se implementa producto, altera migraciones/pruebas, instala dependencias o ejecuta commit/push/merge/rebase/tag. No se introduce defecto inducido. Los 961 tests backend y 54 frontend son evidencia histórica, no ejecución actual ni prueba de la nueva política. Lint/format:check/npm test/PostgreSQL/arranque no ejecutados en esta sesión exclusivamente documental; Verificación documental: 62 referencias locales en 14 documentos comprobadas sin destinos inexistentes, sin espacios finales; git diff --check aprobado. Rama y HEAD permanecen iguales. Revisión humana, autorización de incrementos e integración pendientes.

## Contrato de tarifas recibido de David — 2 de noviembre de 2026

Fuente: respuesta de David pegada por Leslie. Fetch actualiza origin/develop a 1fb0ade; rama de tarifas publicada en 43a0a30; PR #39 comprobada merged. La rama local de Leslie permanece c7ceed9, con borradores documentales sin commit.

| Área de Leslie | Evidencia actual | Próxima condición |
| --- | --- | --- |
| L-01, proveedor de tarifa | API tariffQueries publicada e integrada: findPublishedByRouteSheetId y findPrice; pares explícitos, bps 0..10000, congelación al publicar y revisión comercial | Desempate confirmado por Leslie: conservar categorías empatadas y aplicar una vez. Completar acreditación con Shirley y conciliación del desglose; después autorizar cálculo puro |
| L-02, proveedor de viaje | David confirma identidad estable y reglas comerciales; tripQueries.findBookableById es propuesta, no implementación | Precisar posición/fecha de embarque y contrato con inventario histórico de Edwin |
| Calidad del tarifario de David | 110 pruebas dirigidas reportadas; fallos globales y arranque bloqueado documentados en ROUTE-SHEETS-05/PR #39 | No presentar integración como prueba global aprobada; reproducción y revisión pendientes |

Detalles en [BOOK-05-L01](specs/BOOK-05-L01.md) y [BOOK-02-L02](specs/BOOK-02-L02.md). No código, migraciones, dependencias, cambios de pruebas ni operaciones de commit/publicación/integración en esta sesión. No se repiten pruebas de producto para este registro documental.

## Inventario de Edwin recibido — 2 de noviembre de 2026

Leslie transmite respuesta de Edwin sobre FLEET-06. Comprobación independiente: origin/develop 7c150c7 contiene 7d6353a y API seatQueries.listByBus({ busId, cooperativeId }); ya existe PR #41, por lo que «sin PR» en el mensaje recibido es histórico. API con UUID de asiento por bus, geometría/categoría NORMAL/offered y errores propagados. Ver actualización de [L-02](specs/BOOK-02-L02.md) y [L-03](specs/BOOK-03-L03.md).

El mínimo permite preparar integración de NORMAL ofrecidos; no acredita versión por hoja, VIP/accesibilidad, viaje comercializable ni compra completa. No se atribuye aceptación del contrato a Leslie por reenviar el mensaje. Confirmación/autorización y coordinación con David pendientes. Sin cambios funcionales ni repetición de pruebas del proveedor.
## Documentos locales de Shirley revisados — 2 de noviembre de 2026

Leslie aporta mensaje y cuatro adjuntos PAGOS-01/02/CORR-01/CAJA-01. [Revisión de contratos](reservas-contrato-pagos-revision.md) distingue implementación reportada, confirmaciones históricas atribuidas por Shirley y propuestas nuevas. Su rama feature/PAGOS-02-aprobar-comprobante es local según reporte, HEAD 4e6bbf7 con cambios adicionales sin commit; no se certifica código privado ni prueba productiva con Bookings. L-01: acreditación previa al total aceptado propuesta, respuesta de Leslie pendiente; L-04/L-05: versión, contexto autorizado, corrección y caja sin contrato final. Corregir en los borradores de pagos las alusiones desactualizadas a ventanas 3/15 y efectivo como totalmente sin decidir frente a PR #35. Solo notas documentales propias, sin tocar adjuntos/implementación de Shirley, pruebas, migraciones, dependencias o Git de publicación.
### Acreditación: confirmación de Leslie, 2 de noviembre de 2026

Respuesta humana en este chat: «Sí, verificar antes del total aceptado». Se acepta la propuesta de Shirley de acreditar antes de que el comprador acepte el total y pague. Una estimación anterior no equivale a resumen final aceptado ni autoriza pago con beneficio sin verificar. Esta confirmación reemplaza el pendiente sobre el momento de acreditación; siguen pendientes autoridad verificadora, evidencia, registro y acceso privado. No autoriza una integración ficticia ni acredita implementación. Los demás acuerdos de versiones, correcciones y efectivo propuestos siguen pendientes.
## L-01: tabla de ejemplos preparada — 2 de noviembre de 2026

Leslie solicita completar la tabla, sin implementar cálculo. [Tabla propuesta](reservas-cotizacion-ejemplos.md), enlazada en BOOK-05-L01: 24 casos monetarios, edades, empates, acreditación, hojas, redondeo por pasajero y datos inválidos. Los 24 exactos/totales se contrastaron con aritmética entera/racional y decimal independiente; seis edades y suma por pasajero comprobadas. No son pruebas del módulo ni acreditan proveedores reales. No se cambió passenger-quote.js, sus pruebas ni la política histórica implementada. Sin lint/Jest/PostgreSQL/arranque al ser documentación; quedan revisión de tabla, desglose, acreditación, fechas ambiguas, total cero y techo de total antes de autorizar cálculo nuevo. Commits autorizados por Pablo: backend `daa608a`, frontend `7af00e4` y documentación en el tercer commit de la rama. Publicación autorizada; revisión e integración pendientes.
## Preparación de archivos para Shirley — 2 de noviembre de 2026

BOOK-06-L04 y BOOK-07-L05 incorporan el estado actual de confirmaciones y pendientes, incluidos los cambios sin commit posteriores a c7ceed9. Shirley propone conciliar primero findForPayment; no hay autorización nueva de implementación. Se preparan dos copias documentales para intercambio manual y ZIP, cotejadas con los originales; no copia del proyecto ni modificación de Git. API de pagos de Bookings sigue pendiente. La propuesta de consecuencia al vencer corrección de 15 minutos no queda aprobada por enviar archivos. Sin mensaje externo ni pruebas funcionales en esta sesión documental.
## L-05: propuesta de lectura autorizada preparada — 2 de noviembre de 2026

Leslie pide avanzar en la propuesta mientras Shirley responde. [Contrato propuesto findForPayment](reservas-find-for-payment-propuesta.md), enlazado en BOOK-07-L05: firma/contexto, matriz de permisos, DTO y errores con 20 ejemplos previstos. Registra cambio explícito del puerto antiguo sin contexto, límites de estados/datos reales y efectos de lectura nulos; no permiso por UUID, rol de body o tenant elegido. No implementado ni aprobado por Shirley. Revisar contrato antes del incremento de código; no migraciones/dependencias ni pruebas funcionales en esta preparación. Los archivos de intercambio anteriores para Shirley conservan su contenido previo y no se sobrescriben con una nueva versión sin avisar.
## L-05: respuesta técnica a conciliación de Shirley — 2 de noviembre de 2026

Revisados los dos contratos recibidos; versión consolidada sustituye su primera firma de un objeto. Se comprueba estáticamente que createdAt es el mismo startedAt con el que se calcula expiresAt en creación local, sin nueva ejecución de pruebas. Se propone minimizar ownerId a carga y, ante falta de recepción persistida, primer lector base sin canUploadProof, sin datos de recepción inventados y sin habilitar carga productiva. Requiere confirmación de Shirley; Auth/contexto y errores con Pablo, más autorización posterior de implementación. Detalles en reservas-find-for-payment-propuesta.md §12 y BOOK-07-L05. Otros pendientes de pagos conservados; no se crea otra ronda de decisiones sobre reglas ya confirmadas. Solo documentación, sin código, pruebas, migraciones, dependencias o Git de publicación.
## Conciliación con PR #46/#47 y decisión de corrección — 2 de noviembre de 2026

Fetch: origin/develop 1dcbd6d. GitHub confirma PR #46 (contrato) y #47 (bandeja/adaptador consumidor) integradas. Se leyó contrato publicado: proofWindowStartedAt y duración explícitos, recepción aceptada persistida, DTO con canUploadProof, contexto userId/role/cooperativeId y códigos seleccionados. El lector reducido local sin booleano queda superado como propuesta de compatibilidad; falta spec de persistencia y conformidad, no otra aceptación genérica del diseño seleccionado por delegación reportada.

Leslie confirma expresamente en este chat: cerrar edición al vencer 15 minutos y mantener revisión/asientos, sin rechazo/liberación automáticos. Los demás detalles de corrección y mutaciones siguen pendientes. [Conciliación de once puntos](reservas-pagos-conciliacion-20261102.md) registra contratos vigentes, propuestas, responsables y objetivos de fechas no comprometidos. Rama local c7ceed9 sin integrar remoto; proveedor aún no implementado. No pruebas funcionales nuevas, código, migraciones, dependencias, commits o publicación. Las copias ya preparadas para Shirley son instantáneas anteriores.
## Incremento técnico persistencia/lector preparado — 2 de noviembre de 2026

[BOOK-07-L05-T1](specs/BOOK-07-L05-T1.md), borrador completo para autorización, concreta migración nueva, creación atómica y API de lectura de PR #46; 18 grupos de aceptación previstos, sin pruebas ejecutadas ni implementación. Define tratamiento seguro de historia desconocida y restricciones/reversión sin editar migraciones antiguas. origin/develop actualizado a 1daa3c4; PR #49 de viajes comprobada integrada. Rama local conserva c7ceed9 y cambios documentales; no integración/publicación. No se reabre el contrato seleccionado ni se atribuye aprobación de este esquema técnico. Próximo paso: autorizar pasos A–C e implementar con PostgreSQL aislado, lint/formato/suite y arranque real.
## L-05 A–C: lector y persistencia verificados localmente — 2 de noviembre de 2026

Autorización expresa de Leslie en este chat. [BOOK-07-L05-T1](specs/BOOK-07-L05-T1.md) y [guía/evidencia](reservas-lector-pagos.md): migración nueva 1793740000000, nuevas reservas con plazo/ausencia conocida atómicos, historia UNKNOWN, protección de hechos y lector paymentQueries.findForPayment real. Código en feature/BOOK-03-resumen-creacion-dominio sobre c7ceed9, sin commit/PR ni integrar develop.

npm run lint aprobado. npm test final: 839 unitarias + 206 integraciones = 1045 aprobadas, 68 suites; 84 pruebas nuevas incluidas. Arranque real y sesión/revocación comprobados. Consumidor de PR #47 leído de Git en memoria y PostgreSQL aislado: nueve comprobaciones aprobadas, sin conectar rutas productivas ni copiar proyecto. Formato de 10 JS del incremento aprobado; format:check global sigue fallido en 24 archivos ajenos. Prueba previa de reversión ahora alcanza su migración por nombre conservando aserciones; primer fallo documentado y repetición global aprobada. No pruebas borradas/omitidas ni timeouts ampliados.

Entorno QA exclusivo busesuta-leslie-lector, PostgreSQL 16.13 inicialmente sin tablas, Node 24.21.0; sin .env/cuentas reales/dependencias nuevas. Retirada confirmada: contenedor y red busesuta-leslie-lector eliminados, sin recursos propios restantes. Recepción/expiración real, venta/liberación, rutas Payments, cotización/proveedores de compra y revisión humana siguen pendientes; no declarar integración/cierre o compra comercial completa.
## Checkpoint de commit y siguiente borrador — 2 de noviembre de 2026

Leslie pide continuar y avisar cuándo guardar un commit. Se informa que el lector/persistencia de BOOK-07-L05-T1 está listo para commit local con mensaje sugerido feat(reservas): agrega lectura autorizada para pagos; no se hace stage, commit o push. [Recepción/expiración T2](specs/BOOK-06-L04-T2.md) preparado como borrador con bloqueos/resultados/pruebas. Autoridad de operación durable y estado EXPIRED compatible con consumidor requieren contrato específico con Pablo/Shirley; no inventar un SERVICE ni usar contexto del lector para escribir. Sin cambios funcionales desde las 1045 pruebas aprobadas; no se repiten por estos cambios Markdown. Rama/HEAD conservados, develop consultado 1daa3c4.

### Conciliación documental de Pagos — 2 de noviembre de 2026

- Se leyeron íntegros los dos adjuntos de Leslie y el código actual de lectura/carga/listado, y se comprobó el remoto con GitHub sin incorporar commits a la rama local. Su rama `feature/BOOK-03-resumen-creacion-dominio` no apareció publicada; `c7ceed9` y los borradores posteriores son procedencia reportada, no código inspeccionado de esa rama.
- Leslie confirmó acreditar antes del total aceptado/pago; quién verifica, documentos y registro siguen pendientes. Conserva recepción–expiración, venta idempotente y rechazo justificado. Versiones, importe observado, vencimiento de corrección, caja e invitado siguen con los pendientes expresos de sus adjuntos.
- Pablo aceptó revisar PAGOS-02/03/CORR-01/CAJA-01. Correo e invitado son propuestas de contrato todavía por completar; PDF/JPEG/PNG es su recomendación, no una ratificación atribuida a Shirley por copiar un borrador de respuesta. El máximo de 5 MiB sí consta confirmado.
- Resultado verificable de esta entrega: contrato de lectura propuesto con contexto, DTO, errores y ejemplos; referencias en PAGOS-01/02 y conciliación de CORR-01/CAJA-01. Aceptación humana y código pendientes. El trabajo planificado para el 1 de noviembre no se marca cerrado ni se retrofechan las respuestas del 2.
- Se recibió después la propuesta concreta de Leslie con 20 escenarios y se consolidó el documento principal para no mantener dos contratos activos incompatibles. Se recomienda su firma de dos argumentos y clasificación de integridad 500/temporal 503. Pendientes concretos: contexto Auth, minimización de ownerId, createdAt como inicio del plazo y soporte real de ausencia de recepción con el esquema actual. El listado de Payments necesita adaptación de nombres/contexto/errores, todavía sin ejecutar.
- Verificación documental de la segunda conciliación: `git diff --check` aprobado; 59 enlaces locales de seis documentos sin destinos inexistentes. Los SHA-256 de los 20 archivos backend con cambios previos/no seguidos se conservaron idénticos; no se modificaron frontend ni pruebas. No se ejecutan lint, formato de JavaScript, PostgreSQL ni pruebas funcionales por un cambio solo documental. Los 20 escenarios del contrato son pruebas futuras, no resultados ejecutados.

### Preparación local de revisión PAGOS-02 — 2 de noviembre de 2026

- Se volvieron a consultar ramas/PR y develop por GitHub: develop `8fdf7e4`; la colección de PR abiertas solo devolvió #44 de Fleet, sin PR abierta de PAGOS-02. La base común pública `518c46b` permite contrastar los cambios remotos; la comparación con HEAD local no publicado devolvió 404. No se incorporó develop ni se sustituyó trabajo existente.
- Se repitió `npm test` completo: 594 unitarias y 120 integraciones aprobadas con PostgreSQL 16.13 temporal exclusivo. El primer intento restringido tuvo seis fallos HTTP EACCES; la repetición permitida pasó sin cambiar pruebas. Lint y formato propio (28 JS) aprobados; formato global fallido en 48 archivos ajenos. Arranque real de server.js: health 200 y listado/aprobación sin sesión 401; recursos temporales retirados.
- Se registraron resultados y [borrador de PR](evidence/PAGOS-02/2026-11-02-preparacion-pr.md) en PAGOS-02 §15. Esta preparación no aprueba lectura/mutaciones nuevas ni acredita venta productiva o integración. Solo se editaron documentación y evidencia; código, pruebas, migraciones y dependencias conservados. Sin commits, push, merge, rebase, tags ni envío de mensajes.

### Respuesta de Pablo y pruebas HTTP independientes — 2 de noviembre de 2026

- Respuesta humana adjunta de Pablo leída completa y registrada en el contrato principal: origen Auth y matriz confirmados; proyección mínima y códigos nuevos propuestos. Formatos PDF/JPEG/PNG y 5 MiB ratificados. AUTH-INVITADO-01, CORREO-01 y AUTH-06 son borradores locales reportados; no se inspeccionaron ni se inventó su publicación o disponibilidad.
- Nuevo archivo de integración de Payments con 14 casos HTTP, Auth y PostgreSQL reales: aislamiento de cooperativas, sesión/roles/CSRF, bytes privados, intención/actor, repetición, concurrencia y respuesta perdida. Reservas continúa simulado; no se cambió producción, migraciones, dependencias, pruebas previas o sus límites. Los 20 archivos backend previos conservan sus SHA-256.
- Prueba dirigida: 14/14 aprobadas. Primera ejecución global: 594 unitarias aprobadas y salida 1 durante integración sin detalle final, causa no determinada. Repetición de integración: 134/134 aprobadas. Repetición final de npm test con salida conservada: 594 unitarias + 134 integraciones (728 total), salida 0. Lint y formato propio de 29 JS aprobados; formato global fallido en 48 archivos ajenos. PostgreSQL temporal exclusivo retirado.
- GitHub: develop continúa en `8fdf7e4`; PR abiertas #44 y #45, ninguna de PAGOS-02. No se incorporó esa base ni se certifica combinación. [Evidencia](evidence/PAGOS-02/2026-11-02-integracion-http.md) y borrador de PR actualizados. Sin commits, push, merge, rebase, tags, aprobación humana de implementación ni cierre de tarea.

### Adaptador consumidor y descripción detallada de PR — 2 de noviembre de 2026

- GitHub: PR #45 integrada, develop `3d053a4`; PR #46 abierta y fuera de borrador, APPROVED por Shirley sobre `ad74d25` para su diseño/documentación. La comparación desde `518c46b` registra 80 commits remotos posteriores y cambios de composición/docs, sin cambios backend de Payments. No se incorporó ni verificó esa combinación; sin PR abierta de PAGOS-02.
- Se registró §17 en PAGOS-02 antes de implementar tres archivos nuevos: error de consulta, adaptador por API pública inyectada y suite de 74 pruebas. No se conectó a rutas ni se modificaron casos de uso/composición; no se inventan proveedor o recepción. Los 20 archivos backend premodificados conservan sus hashes; tampoco se editó la suite HTTP anterior.
- Lint aprobado; formato propio de 32 JS aprobado; formato global fallido en los mismos 48 archivos ajenos. Suite dirigida 74/74. `npm test` completo con PostgreSQL temporal exclusivo: 668 unitarias + 134 integraciones, 802 total, salida 0; contenedor retirado. Arranque real anterior conserva alcance: no se repite por este adaptador no conectado.
- [Evidencia del incremento](evidence/PAGOS-02/2026-11-02-adaptador-lector.md) y [descripción detallada de PR](evidence/PAGOS-02/descripcion-pr.md). Revisor principal Pablo confirmado; Leslie revisión complementaria propuesta, sin segunda aprobación obligatoria inferida. Proveedor/conexión, contratos de mutaciones, revisión humana y combinación con develop pendientes. Sin commits, push, merge, rebase, tags o publicación.
- Comprobación final: PR #46 pasó a `782f54a` con conciliación documental, sin cambiar el contrato del lector de `ad74d25`. No se atribuye aprobación nueva al commit posterior. `git diff --check` aprobado; 89 enlaces locales de diez documentos sin destinos inexistentes, sin validar anclas/URLs externas.
- Preparación de selección para publicación: PAGOS-CORR-01 y PAGOS-CAJA-01 permanecen como archivos locales separados. Sus filas se conservan sin enlaces a specs que no se incluirán en la PR de PAGOS-02. Los comandos propuestos seleccionan rutas concretas; no se ejecutó staging, commit o publicación en esta preparación.


## Leslie: resolución de conflictos de PR #51 — 2 de noviembre de 2026

PR [#51](https://github.com/Pato77232/ProyectoBusesUTA/pull/51), rama feature/BOOK-03-resumen-creacion-dominio, hacia develop, en borrador. Leslie autoriza incorporar develop 5abc36d en su rama publicada 67b333b y guardar/publicar la resolución. Once conflictos resueltos preservando módulos, suites, contratos y evidencia de ambos lados; no merge de PR hacia develop.

BOOK-07-L05-T1 conserva alcance A–C. Lint backend/frontend aprobados; 1572 unitarias backend y 181 pruebas frontend aprobadas; Nginx real, ocho grupos Chrome y nueve comprobaciones con consumidor Payments aprobados. Integración global 459/462 antes de ajustar dos pruebas de reversión, verificadas después; persiste timeout de fotografías de Fleet. Formato global: 17 archivos ajenos pendientes. No declarar suite global aprobada.

Base previa de develop: actualización bloqueada por orden de migración create-bookings; historia intacta. Requiere estrategia no destructiva acordada con Pablo antes de desplegar. No se editaron migraciones ni se debilitaron expectativas/timeouts. [Evidencia y siguiente incremento propuesto](evidence/BOOK-07-L05-T1/2026-11-02-conciliacion-pr51.md). Contenedor/red/bases temporales retirados; revisión humana de Pablo/Shirley pendiente. Los registros anteriores de «sin PR» o «develop no incorporado» conservan su fecha histórica y quedan supersedidos por esta actualización.


## Leslie: desbloqueo de migraciones de PR #51 — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-07-L05-T1, catálogo de migraciones | Implementado y probado en la rama feature de PR #51; revisión humana pendiente | [Evidencia](evidence/BOOK-07-L05-T1/2026-11-03-catalogo-migraciones.md). Originales intactos, nueva entrada 1793820000000 posterior a develop, catálogo explícito y rechazo previo de historia heredada/desconocida. Base vacía y esquema de develop con datos conservados; rollback y bloqueo reales. |

HEAD inicial 901d308 limpio; origin/develop contrastado en 2df5949 con las mismas 17 migraciones. No se incorpora incidentalmente su código posterior de Auth. Repetición completa final: 1588 unitarias + 474 integraciones = 2062 aprobadas, 116 suites; arranque real incluido. Última comprobación dirigida 28/28 y lint aprobados; formato propio aprobado, formato global pendiente en 17 archivos ajenos. Timeout anterior de fotografía conservado como incidencia; prueba aprobada finalmente sin cambios ni ampliación de tiempo. Primera regresión de historial vacío corregida y verificada, sin debilitar aserciones.

Leslie autoriza commit/publicación solo en su rama y actualización de descripción; PR en borrador, sin merge a develop ni aprobación humana inferida. Bases persistentes no consultadas: cualquiera con originales aplicados requiere un plan aparte y se rechaza sin conversión. No cambia la disponibilidad de recepción/venta/liberación ni proveedores comerciales pendientes.

Limpieza confirmada: bases catalog_<UUID>_test retiradas por sus fixtures; contenedor y red busesuta-leslie-migraciones eliminados al terminar. Sin recursos propios restantes ni cambios a los demás servicios Docker.


## Leslie: conciliación de PR #51 con Auth/VIP — 3 de noviembre de 2026

Rama feature/BOOK-03-resumen-creacion-dominio desde 4e252c1, incorporando develop 04868b2 por autorización de Leslie. Único conflicto textual en este registro: se conservan evidencias de ambos lados. Catálogo activo actualizado a 19 entradas (18 de develop + instalación de Reservas), manteniendo exclusión exacta de originales y validación estricta.

[Evidencia](evidence/BOOK-07-L05-T1/2026-11-03-conciliacion-vip.md): 29 comprobaciones dirigidas de catálogo; 1614 unitarias + 493 integraciones = 2107 backend aprobadas, 122 suites, con arranque real. Frontend lint y 181 pruebas aprobados. Lint y formato propio aprobados; formato global pendiente en 17 archivos ajenos. Se verifica conservación de asiento VIP en la copia de develop actual y actualización con datos de la base anterior de 17 migraciones.

Código de Auth/Fleet y migraciones de ambas partes conservados, sin adaptar incidentalmente cotización o proveedores de compra. Resolución para revisión de Pablo/Shirley, sin autoaprobación ni merge hacia develop. Los registros anteriores mantienen su alcance histórico.


## Leslie: revisión humana y siguiente incremento — 3 de noviembre de 2026

GitHub comprobado: PR #51 abierta, fuera de borrador y sin integrar, f0a9c2f; PabloToapanta APPROVED el 3 de noviembre, Shirley solicitada. No se marca integrada/cerrada ni se modifica esa rama publicada. Origin/develop 517473d contiene documentación nueva de Fleet; PR #55/#56 de lectura de Pagos y #59 de Fleet siguen abiertas.

Preparación local separada: feature/BOOK-06-recepcion-expiracion desde f0a9c2f, sin publicar. BOOK-06-L04-T2 continúa en borrador de contrato. [Propuesta concreta](contratos/recepcion-reservas-pagos-propuesta.md): puerto interno ligado a consulta persistida de Payments, outcomes recuperables y compensación restringida, compatibilidad de EXPIRED y matriz de carreras/fallos. Tres decisiones compartidas pendientes; no se implementan comandos por la aprobación del lector.

Se detectan dos adaptaciones necesarias del consumidor actual: no marcar entregado cualquier resultado resuelto y no borrar evidencia por errores de vínculo/fuente/timeout. No se modifica el código de Shirley. Cambios únicamente Markdown; validación documental propia, sin nuevas pruebas funcionales ni resultados reutilizados como integración de este borrador. Sin commits, push, merge de PR, tags, dependencias o lectura de secretos.


## Leslie: recepción y expiración locales — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-06-L04-T2, incremento B | Implementado y probado localmente en feature/BOOK-06-recepcion-expiracion desde f0a9c2f; sin commit/publicación ni revisión humana | [Spec](specs/BOOK-06-L04-T2.md), [evidencia](evidence/BOOK-06-L04-T2/2026-11-03-recepcion-expiracion.md). Primera recepción y expiración serializadas, resultado durable, rollback y recuperación tras respuesta perdida. Fuente externa QA persistida, no conexión productiva con Payments. |

Leslie delegó escoger el diseño y continuar; no se inventa aprobación individual de Shirley/Pablo. Esta actualización sustituye el estado de preparación solo documental anterior. Origin/develop contrastado en 1a411ef, sin incorporación; PR #51 y su rama publicada no cambian.

npm test completo: 1657 unitarias y 514 integraciones aprobadas (2171, 124 suites), con arranque real. Caso posterior adicional de dos expiradores simultáneos + catálogo: 38/38 dirigidas. Lint y formato propio aprobados; formato global mantiene 17 archivos ajenos. Frontend lint y 181 pruebas aprobados. Fotografías pasó sin ampliar timeout ni cambiar expectativas. Contenedor/red exclusivos retirados, sin tocar servicios ajenos.

Compatibilidad de lectura EXPIRED con carga deshabilitada implementada en lector y adaptador preparado. C sigue pendiente: fuente pública real de Payments, autorización inicial UPLOAD_PROOF y adaptador que interprete outcomes/compensación. D sigue pendiente: planificador y recuperación de candidatos. Venta, rechazo, correcciones, caja e invitado separados. Este resultado no certifica compra completa ni integración.

Leslie autoriza posteriormente el commit y push de BOOK-06-L04-T2 en su rama feature/BOOK-06-recepcion-expiracion. La autorización no incluye merge ni acredita revisión humana de este incremento.


## Leslie: corrección de conflicto de PR #51 con Pagos Web — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-07-L05-T1, conciliación de PR #51 | Conflicto resuelto en feature/BOOK-03-resumen-creacion-dominio, incorporando develop 1a411ef desde f0a9c2f; publicación autorizada | [Evidencia](evidence/BOOK-07-L05-T1/2026-11-03-conciliacion-pagos-web.md). Se conservan test/lint y comprobadores de Reservas/Pagos, sin migraciones ni negocio nuevos. No integra la PR. |

Backend: lint y 2108 pruebas aprobados (1615 unitarias + 493 integraciones, 123 suites), con arranque real. Frontend: lint y 205 pruebas aprobados; Nginx con recursos de ambas pantallas y ocho grupos Chrome de Reservas aprobados. Formato propio aprobado; global mantiene 17 archivos ajenos. Fotografías sin cambios y aprobadas. Recursos QA exclusivos retirados.

PR #51 abierta y Ready for review; se verificaron aprobaciones anteriores de Pablo y Shirley, sin atribuirlas al commit de resolución. La rama feature/BOOK-06-recepcion-expiracion continúa intacta en 4233811. Conexión productiva de Pagos y comandos nuevos siguen separados; no se declara compra completa ni cierre.


## Leslie: BOOK-06-L04-T2 actualizado con develop — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-07-L05-T1 / PR #51 | Integrada por Leslie en develop mediante 5a40702, 17:48:31Z, comprobado en GitHub | Los registros anteriores conservan su alcance histórico. No implica aprobación del incremento B de recepción. |
| BOOK-06-L04-T2, incremento B | Publicado inicialmente en 4233811; combinación con develop 5a40702 resuelta y probada, publicación autorizada para preparar PR | [Spec](specs/BOOK-06-L04-T2.md), [evidencia](evidence/BOOK-06-L04-T2/2026-11-03-actualizacion-develop.md), [descripción](evidence/BOOK-06-L04-T2/descripcion-pr.md). Sin PR nueva ni revisión humana acreditadas. |

Único conflicto en este registro, conservando ambas evidencias. Catálogo de 20 entradas; originales y código productivo de B intactos. Regresión nueva de actualización desde las 19 migraciones integradas con reservas/plazos/ocupaciones conservados.

Backend: lint y 2173 pruebas globales aprobadas (1658 unitarias + 515 integraciones, 125 suites), con arranque real; catálogo ampliado posterior 14/14 dirigido. Frontend lint y 205 pruebas, Nginx y ocho grupos Chrome aprobados. Formato propio aprobado; global mantiene 17 archivos ajenos. Fotografías sin cambios y aprobadas; bases/contenedores/redes propios retirados.

Diff de la nueva PR limitado a recepción/expiración. C sigue pendiente (fuente real de Payments, autorización inicial y compensación segura); D sigue pendiente (planificador/recuperación). No se declara compra comercial completa, revisión humana ni integración de B.


## Leslie: adaptador seguro de aviso de Payments — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-06-L04-T2 / PR #60 | Integrada en develop b4fe717 a las 19:07:02Z, comprobado por GitHub | Recepción/expiración internas integradas; C y D conservan sus pendientes. |
| BOOK-06-L04-T3, C1 | Implementado/probado localmente en feature/BOOK-06-adaptador-aviso-pagos desde b4fe717, sin commit/push/PR ni revisión humana | [Spec](specs/BOOK-06-L04-T3.md), [evidencia](evidence/BOOK-06-L04-T3/2026-11-03-adaptador-aviso.md). Adaptador público de resultados de Bookings para Payments, sin activar servidor/rutas. |

PR #55 ca63a36 y #56 15218ae de Shirley siguen abiertas, comprobadas directamente; no se duplica su lector ni su prueba. C1 preserva ACCEPTED y solo convierte REJECTED_EXPIRED vinculado en el error existente de plazo. Fallos, clases genéricas de rechazo, vínculos distintos y resultados inválidos conservan incertidumbre sin autorizar borrado.

Primera global: 1688 unitarias + 521 integraciones = 2209 aprobadas, 127 suites, con arranque real. Repetición final tras captura única: todas las unitarias 1689/1689 y cinco integraciones propias 5/5. Casos nuevos: 31 unitarias + cinco integraciones. Lint y formato propio aprobados; global conserva 17 archivos ajenos. Fotografías aprobadas sin cambios; PostgreSQL/red exclusivos retirados.

Fuente QA persistida en pruebas; no procedencia Auth de la carga ni conexión productiva. C2 (fuente pública de Payments y autorización inicial), C3 (composición real y compensación), D (planificador), venta/rechazo/correcciones/caja/invitado siguen separados. Sin nuevas dependencias o migraciones ni pruebas debilitadas. Commit/publicación y revisión humana pendientes; no se marca C1 integrada.

Leslie autoriza posteriormente guardar y publicar C1 de BOOK-06-L04-T3 en feature/BOOK-06-adaptador-aviso-pagos. La autorización no incluye integrar la PR ni activar la conexión productiva.


## Leslie: conciliación de PR #62 con el puente integrado — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-06-L04-T3 / PR #62 | Tres conflictos resueltos en feature/BOOK-06-adaptador-aviso-pagos, combinando 4030709 con develop 61fd65a | [Spec](specs/BOOK-06-L04-T3.md), [evidencia](evidence/BOOK-06-L04-T3/2026-11-03-conciliacion-pr62.md). Un puente compartido, ambos contratos conservados; revisión humana pendiente, sin integrar PR. |

Develop ya incorpora la fuente persistida/createPaymentReceiptModule de Shirley (9131787); la conciliación los conserva y reutiliza. Fábrica de Leslie como fachada, captura inmutable y clasificación segura. Ambas suites originales conservadas byte a byte; siete regresiones adicionales. Sin cambios de fuente SQL, migraciones, rutas, servidor, dependencias o frontend.

Pruebas propias dirigidas: 66 unitarias y 14 integraciones aprobadas. Global: 1724 unitarias aprobadas y 529/530 integraciones; fallo de Fleet por timeout original de 20000 ms en fotografías. Repetición aislada: 17/18, mismo fallo. No declarar suite global aprobada. Lint/formato propio aprobados; global mantiene 17 ajenos. Arranque real aprobado; contenedor/red temporales retirados.

La fuente persistida está preparada, pero la autorización HTTP de carga, procedencia histórica, activación productiva y planificador conservan sus pendientes. Revisión del commit de conciliación y evaluación del fallo de Fleet necesarias antes de integrar.

## Leslie: prerrequisito de carga autorizada, IDs opacos — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-06-L04-T3 / PR #62 | Integrada en develop feb7f75 a las 20:25:30Z, comprobado por GitHub | Timeout de Fleet pendiente; integrar PR no lo resuelve. |
| BOOK-06-L04-T4, I | Compatibilidad de identificadores implementada y probada localmente en feature/BOOK-06-carga-autorizada desde feb7f75; checkpoint c3e9450 local, sin push/PR | [Spec](specs/BOOK-06-L04-T4.md), [evidencia](evidence/BOOK-06-L04-T4/2026-11-03-identificadores-opacos.md). Migración nueva, 21 entradas activas, comprobante/outbox aceptan el ID de texto de Bookings sin alterar los UUID existentes. |

Leslie confirma conservar comprobantes antiguos con archivo sin procesarlos/borrarlos automáticamente y exigir procedencia registrada al flujo nuevo. Se registra como respuesta de Leslie, no aprobación individual de Shirley/Pablo. En la comprobación histórica anterior, quién implementaba la carga seguía consultado y PR #55/#56 estaban abiertas en 7448e1a/15218ae; el estado actual se precisa en la actualización siguiente.

66 pruebas dirigidas aprobadas, con cinco casos nuevos: copia de develop con filas preservadas, down/up canónico, rechazo de down opaco/mayúsculas sin cambios, rollback de segunda tabla y puente real con ID de texto. Global: 1724 unitarias y 534/535 integraciones; fallo de timeout de fotografías de Fleet, no suite global aprobada. Lint/formato propio aprobados; global conserva 17 ajenos. Arranque real aprobado; recursos PostgreSQL/red exclusivos retirados.

La migración no acredita procedencia Auth ni procesa comprobantes antiguos. Consumidor autenticado y activación siguen pendientes; su contrato está en borrador y debe preservar el ID exacto, sin normalización implícita. No se alteran servidor, casos de uso, dependencias, frontend o migraciones existentes. Revisión humana pendiente; sin cierre/integración del incremento local.


### Actualización del reparto y compatibilidad — 3 de noviembre

Shirley comunica feature/PAGOS-WEB-01-bandeja, c1d638f y cambios posteriores sin commit; asume conexión UPLOAD_PROOF/Auth/receptor y procedencia de cada carga. Leslie acepta continuar con migración de IDs y outbox, conservando comprobantes antiguos sin procesarlos ni borrarlos. El código privado de Shirley no se considera publicado o revisado.

Revisión actual: origin/develop c08ce6c; PR #55 integrada en 75ee7a0, #56 todavía en borrador. Las observaciones previas de ambas abiertas se conservan como historia. Los archivos de las 20 migraciones y catálogo base son idénticos a feb7f75. Esta rama no integra los nuevos commits de develop; el registro documental conserva sus filas vigentes sin mezclar cambios productivos.

Prerrequisito adicional de compatibilidad: conservar booking_id sin trim al reconstruir comprobantes evita insertar un ID diferente en el outbox. Modelo, escritura/lectura, separación por espacios/case y replay del receptor cuentan con pruebas nuevas. No se modifica la carga legada ni se activa su composición. Validación global nueva: 1729/1729 unitarias y 537/537 integraciones aprobadas (2266), incluido arranque real. Lint/formato propio aprobados; formato global mantiene 17 archivos ajenos. Fotografías pasó sin cambios de código/timeout; se conserva el antecedente intermitente. Estos resultados tienen alcance de esta rama, no de una combinación de aplicación con develop no incorporada.

Planificador T5 preservado aparte en stash 38fd1d8 de feature/BOOK-06-planificador-expiracion, sin pérdida de sus archivos y sin incorporarlo a esta entrega. Revisión humana/commit de ajustes/publicación pendientes.


Leslie autoriza guardar y publicar únicamente el incremento de identificadores en feature/BOOK-06-carga-autorizada tras las 2266 pruebas aprobadas. Revisión humana e integración siguen pendientes; planificador excluido de esta publicación.

## Leslie: planificador automático de expiración — 3 de noviembre de 2026

| Spec / área | Estado comprobado | Evidencia y límite |
| --- | --- | --- |
| BOOK-06-L04-T4 / PR #64 | Integrada en develop c95cc73 el 3 de noviembre, 23:35:53Z | Comprobado por Git y GitHub; no significa conexión Auth de carga ni aprobación del planificador. |
| BOOK-06-L04-T5 / planificador | Recuperado y adaptado localmente en feature/BOOK-06-planificador-expiracion, base actual 4bb6861; commit/publicación autorizados, revisión humana pendiente | [Spec](specs/BOOK-06-L04-T5.md), [evidencia](evidence/BOOK-06-L04-T5/2026-11-03-planificador.md). Lotes periódicos, recuperación tras reinicio y cierre con drenaje; conserva recepción aceptada e históricos desconocidos. |

Verificaciones anteriores sobre feb7f75/c95cc73 conservadas en la evidencia, incluidos los timeouts históricos de fotografías. Validación final sobre 4bb6861 y catálogo 22: 1772/1772 unitarias y 564/564 integraciones, 2336 pruebas en 135 suites aprobadas, incluido arranque real. Lint y formato propio aprobados; formato global conserva 17 archivos ajenos. Fotografías pasó sin cambiar código/timeout, sin declarar resuelto su antecedente intermitente. Commit/push y preparación de PR autorizados; revisión humana/integración pendientes.

Se preservó el registro completo de develop y la sección propia al resolver el único conflicto del stash, estado-proyecto.md. Código aplicado sin conflictos; no hay cambios al catálogo, migraciones o dependencias. Stash 38fd1d8 conservado como respaldo, con sus 14 archivos originales. Rama avanzada de forma fast-forward sin commits exclusivos anteriores, sin merge/rebase ni cambios a main/develop.

Shirley asume la conexión de carga/autorización en su trabajo propio. No se duplica ese consumidor ni se implementan ventas/rechazos, acreditación, consecuencias nuevas del plazo de corrección o pantallas. El planificador conserva todas sus tareas en este incremento independiente.


Actualización previa a publicación: develop avanzó a 4bb6861 con FLEET-09 y catálogo 22; la rama del planificador se avanzó sin commits exclusivos y se recuperó desde respaldo 85bc73e. Se conserva rollbackBefore integrado para las pruebas de migración y no se modifica el catálogo como parte de T5. Commit/push y preparación de PR autorizados por Leslie; revalidación global completada con 2336 pruebas aprobadas. Los resultados anteriores de c95cc73 se mantienen como historia, sin atribuirlos a esta combinación nueva.

## Leslie: cotización configurada y revisión tarifaria — 4 de noviembre de 2026

`BOOK-05-L01` tiene un incremento local implementado: tarifa explícita, recargo VIP, mayor beneficio elegible, categorías empatadas y `tariffRevision` en el resumen. La evidencia está en [BOOK-05-L01](evidence/BOOK-05-L01/2026-11-04-cotizacion-configurada.md). La regresión completa comprobada sobre PostgreSQL temporal aprobó 1776 unitarias y 564 integraciones. La activación del catálogo comercial real y la revisión humana siguen pendientes; no se declara integración ni cierre.

## Leslie: rechazo justificado de comprobantes — 4 de noviembre de 2026

En la rama `feature/BOOK-06-L04-T5-leslie` quedó implementado el segundo incremento de `BOOK-09-L07`: `POST /api/v1/payment-proofs/:paymentProofId/reject`, la migración `1794100000000-payment-proof-rejection` y el puente de rechazo hacia Reservas. Exige actor y justificación, marca comprobante y reserva como `REJECTED`, desactiva asignaciones reservadas y permite reintentar de forma idempotente ante una persistencia incierta.

La verificación dirigida aprobó 259/259 unitarias y 22/22 pruebas PostgreSQL. Quedan como siguiente incremento el historial autenticado y el acceso de invitado; revisión humana, push, PR e integración no se declaran realizados.

## Leslie: historial autenticado de reservas — 4 de noviembre de 2026

En la misma rama quedó implementado el historial de `BOOK-09-L07`: `GET
/api/v1/bookings` con cursor opaco y `GET /api/v1/bookings/:id`. Ambos endpoints
usan exclusivamente el `user.id` de la sesión `CUSTOMER`; no aceptan propietario
ni cooperativa desde la petición y devuelven una vista minimizada de la reserva.

La verificación aprobó 1785/1785 pruebas unitarias y 44/44 pruebas PostgreSQL
dirigidas de repositorio. Queda pendiente el acceso seguro de invitado, además
de revisión humana, push, PR e integración.

## Leslie: acceso seguro de invitado — 4 de noviembre de 2026

En la misma rama quedó implementada la migración
`1794110000000-booking-guest-access` y el consumo público
`GET /api/v1/guest/bookings/:token`. El servicio genera tokens aleatorios de
256 bits, persiste únicamente su hash SHA-256, controla vencimiento y marca el
primer consumo como usado. La respuesta no incluye cédulas, comprobantes ni
tokens internos; la emisión recibe un puerto de correo para entregar el enlace.

La cobertura específica y la validación del catálogo aprobaron 18/18 pruebas.
Revisión humana, push, PR e integración siguen pendientes.

## Leslie — lectura de venta para boletos, 4 de noviembre de 2026

Rama feature/BOOK-09-lectura-venta-boletos actualizada por fast-forward a 5c48d22, hotfix #94 integrado. [Spec](specs/BOOK-09-lectura-boletos.md), [contrato interno](contratos/bookings-lectura-boletos.md) y [evidencia histórica y vigente](evidence/BOOK-09/2026-11-04-lectura-boletos.md). Implementados lector privado de venta SOLD y proyección desde snapshot comercial schemaVersion 2, con coherencia de pasajeros, precio y asignaciones y lectura sin efectos. Verificación final tras sincronizar dependencias existentes: npm test aprobado, 1990 unitarias + 662 integraciones, 2652 pruebas/172 suites. Lint, formato global y diff --check aprobados; arranque real health 200 y stop ordenado. Pendientes: revisión humana y consumidor de boletos de Shirley. Leslie autoriza crear commit y publicar esta rama. PR, revisión humana y conexión con Tickets pendientes; funcionalidad no integrada. Cambios previos y respaldo del lector conservados en los stashes documentados. Los fallos anteriores permanecen en evidencia con su base y fecha; no describen el resultado final actual.

## Leslie — acreditación, incrementos B y C, 4 de noviembre de 2026

Rama feature/BOOK-08-acreditacion-web desde 46a96a2; origin/develop observado en 432ae27 sin incorporar. [Spec](specs/BOOK-08-acreditacion-web.md), [contrato B/C](contratos/solicitudes-acreditacion.md), [evidencia B](evidence/BOOK-08/2026-11-04-solicitudes-acreditacion.md) y [evidencia C](evidence/BOOK-08/2026-11-04-revision-acreditacion.md). Solicitudes propias idempotentes, bandeja/detalle por rol y cooperativa y guardado CLERK transaccional con evidencia privada, versión, control de concurrencia y recuperación de respuesta perdida. La revisión alimenta la fuente real del resumen y no crea reserva ni ocupa asientos. Migraciones nuevas B/C al final del catálogo (32), sin alterar previas ni desactivar validación de historia. npm test final aprobado: 2049 unitarias + 686 integraciones, 2735 pruebas/177 suites. Lint, formato global y diff --check aprobados; arranque real health 200, listado/revisión sin sesión 401 y no-store, cierre ordenado. Pendientes: D (pantalla/flujo web conforme a DESIGN.md), revisión humana e integración. Sin commit/push/PR. La API anterior de acreditación mantiene su semántica; no se afirma serializar sus revisiones posteriores. La API de boletos de PR #98 está integrada en 46a96a2; no acredita emisión QR/correo.

Actualización posterior BOOK-08: Leslie autoriza commit y push de B/C en feature/BOOK-08-acreditacion-web. Se mantienen los resultados comprobados y los pendientes D/revisión humana/integración; no se declara PR creada.

Actualización D: pantalla local de acreditación implementada, sin commit/push/PR. [Evidencia de pantalla](evidence/BOOK-08/2026-11-04-pantalla-acreditacion.md): lint frontend y 333 pruebas aprobadas; Chrome/PostgreSQL aislado aprobó solicitud desde compra, bandeja CLERK, revisión por teclado, privacidad, reflujo y resumen posterior. El intento de repetir integraciones backend en otra base temporal fue interrumpido por el entorno sin resultado, por lo que no se presenta como aprobado; D no modifica backend y conserva la evidencia B/C. Pendientes: revisión humana e integración.


## C-07 / CRF-000050 — actualización local del 29 de noviembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| [CRF-000050](specs/CRF-000050.md), issue #129 | Pablo | Implementación verificada; develop integrado en la rama de trabajo; revisión humana pendiente | Siete commits publicados. Resolución de conflictos con develop ca81f98: backend 2.278 unitarias + 772 integraciones y una regresión adicional de actualización; frontend 504 pruebas; lint/formato/build y Chrome aprobados. Migración de tipos renumerada a 1794390000000. Base interactiva anterior conservada sin actualizar. [Evidencia de integración y límites](evidence/CRF-000050/merge-develop-2026-11-29.md). PR, revisión y despliegue externos pendientes. |
## C-12 / CRF-000012 — prueba del 30 de noviembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| TENANTS-02, issue #134, PR #165 | Edwin; prueba solicitada por Pablo con asistencia de Codex | Cuatro criterios de aceptación aprobados; regresión técnica pendiente | Base 519c312 probada en copia QA aislada. Backend lint/formato y 2.276 unitarias; integración completa 762 aprobadas/1 fallida en reversión de asientos. Tres suites sobre base usada: 34 aprobadas/2 fallidas; base nueva: 36/36. Diagnóstico P0001 en protección de ventas/rechazos persistidos. Frontend lint y 495 pruebas, Chrome específico aprobados. [Reporte y formulario](evidence/CRF-000012/README.md). Formulario limitado a los cuatro criterios: Todas superadas. Fallo de regresión conservado en el reporte técnico. Commit/push de evidencias solicitado por Pablo; sin cambios de producción ni aprobación humana. |

Corrección ronda 2 (30 de noviembre de 2026, Edwin): causa del fallo de regresión identificada y corregida en las pruebas, sin cambios de producto ni de migraciones. Suite completa sobre base de pruebas nueva: backend 2276 unitarias y 763/763 de integración, frontend 495, lint y formato limpios. Detalle en [TENANTS-02 §8](specs/TENANTS-02.md). Pendiente: decisión del CCC sobre main/develop y revisión de Pablo/David.

## CRF-000040 — Corrección de alta de frecuencias, 1 de diciembre de 2026

La ronda 1 quedó en «Correcciones requeridas» por la ausencia del grupo en el alta. Corrección local en la rama de C-02 con selector, validación y envío de `bus_group_id`. La suite de frontend aprobó 497 pruebas y el recorrido Chrome con API y PostgreSQL aislados aprobó 10 escenarios, incluido el rechazo antes del POST sin grupo y la persistencia del grupo seleccionado. Evidencia del contrato y alcance en [CRF-000040](specs/CRF-000040.md). Publicación y revisión pendientes.

### C-07 / PR #163 — resolución de conflictos del 30 de noviembre de 2026

Pablo autorizó resolver conflictos, crear un commit de integración y publicar la rama de la PR. Base C-07 `29e47fc`, develop incorporado `93f63d0` (incluye C-12 y C-08). Conservadas alta conjunta, tipos y plantillas privadas; migración de tipos renumerada a 1794410000000 sin alterar contenido. Backend: lint/formato y 2.314 unitarias + 787 integraciones aprobadas; frontend: lint y 516 pruebas; ambos recorridos Chrome aprobados. [Resolución, evidencia y límites](evidence/CRF-000050/pr163-resolucion-2026-11-30.md). Bases interactivas y checkout original sin modificar. El commit se publica en la rama de PR #163; revisión humana, integración hacia develop y despliegue pendientes. Confirmación del push por comparación de SHA remoto al entregar.


## C-26 / CRF-000056 — actualización local del 30 de noviembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| [CRF-000056](specs/CRF-000056.md), issue #148 | Pablo | Implementación local completa y verificada; revisión humana pendiente | Rama `feature/CRF-000056-listado-y-filtros-de-flota`, base `94d5efd`. Acceso Consultar flota en el panel, filtro por grupo UUID y Todos, conteo, conservación de filtro al cambiar estado y manejo de vacío/acceso. Node 24: lint frontend/backend y formato backend aprobados; 505 pruebas frontend, 2.276 unitarias y 763 integraciones backend aprobadas. Chrome real con API/PostgreSQL: teclado, 360/1280 y zoom CSS 200 %; desaparición de unidades y 503 mediante lectura simulada expresamente. [Evidencia y límites](evidence/CRF-000056/README.md). Cinco commits y push autorizados posteriormente por Pablo; publicación por comprobar contra el remoto al entregar. Sin PR, integración ni despliegue; no depende de PR #163/#164. |


### C-26 / PR #167 — resolución del 30 de noviembre de 2026

Pablo autorizó resolver conflictos, crear un commit y publicar la rama. Incorporado develop `cd13450` sobre C-26 `d4082f1`; conservados los registros de C-07/C-26 y los accesos de inventario, plantillas, grupos, registro y tipos del panel. Sin cambios en lógica del filtro o backend. Frontend lint y 526 pruebas aprobadas; Chrome C-26 contra API real aprobado. Backend idéntico a `df08570`, cuya evidencia anterior se conserva sin presentarla como nueva ejecución. [Reporte de resolución](evidence/CRF-000056/pr167-resolucion-2026-11-30.md). PR #167 pendiente de revisión humana e integración; push a verificar por SHA remoto al entregar.

## CRF-000041 — C-03 · Borrador del 30 de noviembre de 2026

El estado «En implementación» en Control de Cambios procede del contexto facilitado por Leslie. La rama remota de C-03 apuntaba al mismo commit que `develop` (`ea344181`) al consultar GitHub. Se preparó el [borrador técnico](specs/CRF-000041.md) en la rama local de C-03. La aprobación del borrador y las pruebas funcionales quedan pendientes.

### CRF-000041 — Incremento 1, 1 de diciembre de 2026

Leslie comunicó la conformidad de David para la advertencia. Implementación local en «Generar vista previa» del editor de Hojas de ruta, con recarga del contexto de Flota y mensaje informativo. Pasaron 527 pruebas de frontend. Pendiente revisión funcional, publicación y contratos de descansos y cobertura. [Detalle](specs/CRF-000041.md)

### CRF-000041 — Vista previa del calendario rotativo, 1 de diciembre de 2026

Leslie comunicó la conformidad de David con cinco filas totales en el ejemplo (tres frecuencias comerciales y dos descansos) y con conservar las validaciones al guardar. La vista previa local genera la cuadrícula y señala cuando no puede cubrir las frecuencias y los descansos. Pasaron 529 pruebas de frontend y una comprobación en Chrome a 1280 y 375 píxeles con API ficticia. C-02 integrada en develop 33faacf0. Pendiente conciliación de C-03 con esa base y verificación con el filtro real. [Contrato y alcance](specs/CRF-000041.md)

## C-16 / CRF-000054 — actualización local del 30 de noviembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| [CRF-000054](specs/CRF-000054.md), issue #138 | Pablo | Implementación local completa y verificada; revisión humana pendiente | Rama `feature/CRF-000054-validacion-placa-bus`, base develop `ea34418`. Alta exige ABC-1234; no completa ceros; conserva normalización interna y unicidad. Frontend lint y 546 pruebas; backend lint/formato, 2.338 unitarias y 794 integraciones aprobadas. Chrome con API/PostgreSQL reales: validación, conservación de campos/foto, teclado, 360/1280 y zoom CSS 200 %, alta y duplicado. [Evidencia y límites](evidence/CRF-000054/README.md). Condición CCC sobre tres dígitos documentada como decisión de implementación delegada, pendiente de revisión formal. Cinco commits y push autorizados posteriormente por Pablo; publicación a verificar contra SHA remoto al entregar. Sin PR, integración ni despliegue de CRF54. |
## C-09 / CRF-000052 — actualización local del 30 de noviembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| [CRF-000052](specs/CRF-000052.md), issue #131 | Pablo | Implementación local completa y verificada; revisión humana pendiente | Rama `feature/CRF-000052-editor-panel-administrador`, base develop `cd13450`. Se conserva el editor administrativo de C-08 y el mapa de venta; C-09 añade guard de identidad, retirada del borrador ante 401/403/cambio de cuenta y bloqueo de refresco/guardado concurrentes. Node 24: lint/frontend/backend y formato backend aprobados; 530 pruebas frontend, 2.314 unitarias y 788 integraciones backend. Chrome con API/PostgreSQL reales: creación/edición, acceso por rol/tenant, pérdida de sesión, mapa de 42 asientos con teclado, 360/1280 y zoom CSS 200 %. Fallo de conexión y 403 de escritura simulados explícitamente. [Evidencia y límites](evidence/CRF-000052/README.md). Cinco commits y publicación autorizados posteriormente por Pablo; push por comprobar contra el SHA remoto al entregar. Sin PR, integración ni despliegue de C-09. |


### C-09 / PR #169 — resolución con develop del 30 de noviembre de 2026

Incorporado develop `ea34418` sobre C-09 `e04cbfd` por solicitud de Pablo. Único conflicto: unión de entradas C-09/C-26 en este registro; ambas conservadas. Frontend lint y 540 pruebas aprobadas en Node 24.21.0. Backend y editor/guard idénticos a la versión ya probada; evidencia anterior conservada, sin nuevas ejecuciones backend/Chrome. [Reporte](evidence/CRF-000052/pr169-resolucion-2026-11-30.md). Commit y publicación de resolución en la rama de PR #169; revisión humana e integración hacia develop pendientes.

## C-13 / CRF-000059 — implementación local del 1 de diciembre de 2026

| Tarea | Responsable | Estado | Evidencia y límites |
|---|---|---|---|
| [CRF-000059](specs/CRF-000059.md), issue #135 | Shirley | Implementación local en `feature/CRF-000059-gestion-cooperativas`, desde `develop` `33faacf`; revisión humana pendiente | Baja lógica de cooperativas, edición/detalle y estado en administración; las cooperativas inactivas conservan sus datos, no ofrecen viajes públicamente y bloquean el acceso operativo. Backend lint/formato y 165 unitarias dirigidas; integración Cooperativas 27/27 y búsqueda/próximas salidas 8/8; PostgreSQL temporal validó migración y protección del down; frontend lint y 583 pruebas. La suite backend completa conserva 1 fallo de composición en `server.test.js`; integración completa no aprobada por fixtures de otras suites sin `bus_group_id` y timeouts históricos. No hubo revisión visual manual. Autenticación y Búsqueda requieren una desviación de alcance aún pendiente del CCC antes del PR. [Evidencia y límites](evidence/CRF-000059/README.md). Sin PR, push, integración ni despliegue. **2 de diciembre de 2026:** David autorizó la desviación de Autenticación y Búsqueda. Se integró `origin/develop` (`6b86235`) en la rama: la migración se renombró a `1794450000000-cooperative-status` para quedar después de las de develop (`1794430000000-*` y `1794440000000-*`), conservando su contenido; se resolvieron el catálogo, su prueba unitaria (lista real de 48 migraciones) y los `INSERT` de `trip-queries.test.js` con el orden de develop. Tras integrar: lint backend/frontend, unitarias 2.475/2.475, frontend 595/595; integración de Cooperativas, catálogo, búsqueda, Auth y catálogos de buses 81/82 en una corrida y sin fallos en la siguiente (fallo intermitente de `migration-catalog` al combinar suites; pasa aislado). Prettier marca dos archivos que ya fallan en develop. **Integración posterior con CRF-000058 y CRF-000067 (develop `fb26311`, commit `814f8ac`):** `search-trips.js` aplica primero el filtro de capacidad (058) y luego oculta cooperativas inactivas (059); los archivos de Cooperativas conservan detalle, edición y estado junto a la exportación CSV y su enlace. La prueba unitaria de capacidad de 058 se ajustó al contrato de 059 (cooperativa con `status: 'ACTIVE'`), sin cambiar su aserción. Resultado: lint backend/frontend, unitarias 2.501/2.501, frontend 597/597 e integración de Cooperativas, CSV, búsqueda, Auth y catálogo 87/87 en PostgreSQL aislado. Sin conflictos con `develop`. |

### CRF-000040 / PR #168 — resolución local con develop, 1 de diciembre de 2026

Se incorporó develop `5bb77778` después de la corrección `0c6a7378`. Se conservaron las tres entradas del catálogo en orden y las entradas de ambos lados en este registro. Pasaron 562 pruebas de frontend, la comprobación del catálogo y 10 recorridos en Chrome con API y PostgreSQL aislado desde una base nueva. El validador rechaza con `MIGRATION_HISTORY_UNEXPECTED` un historial que ya tenga las migraciones de Flota 179440 y 179441 sin la 179439 de Frecuencias. Antes de aplicar el cambio en un entorno con datos se requiere confirmar su historial y acordar la transición si corresponde.

### CRF-000041 — conciliación y prueba funcional, 1 de diciembre de 2026

Se incorporó develop `33faacf0` y se conservaron los registros de ambas ramas. Pasaron 583 pruebas de frontend y un recorrido en Chrome con API y PostgreSQL aislado. Se comprobó una cuadrícula de cinco días, tres frecuencias activas del grupo y dos descansos de día completo, con un bus por fila y día. Quedaron fuera una frecuencia inactiva, otra de otro grupo y un bus inactivo. El primer intento no activó la generación porque faltaba la duración obligatoria del ciclo. El recorrido definitivo completó ese campo. Se retiraron los contenedores y datos del simulacro.

## C-15 / CRF-000053 — actualización local del 1 de diciembre de 2026

| Tarea / responsable | Estado comprobado | Evidencia y pendientes |
|---|---|---|
| [CRF-000053](specs/CRF-000053.md) / Pablo | Implementación local completa en `feature/CRF-000053-catalogos-buses`, base `origin/develop` `33faacf`. Cinco commits y push autorizados posteriormente por Pablo; publicación a confirmar contra el SHA remoto al entregar. | Administración General crea/edita/desactiva/reactiva marcas y opciones de chasis; formulario de buses con selectores activos. VIN, placa y unidad se mantienen por bus; snapshots históricos conservados. [Evidencias](evidence/CRF-000053/README.md). Revisión humana, condición formal C1 e integración pendientes. |

Verificación: lint backend/frontend y formato backend aprobados; 583 pruebas frontend, 109 integraciones dirigidas en ocho suites de Flota y recorrido Chrome con stack real aprobados. Migración nueva, actualización histórica y rollback protegido verificados. No se usaron bases interactivas ni se añadieron dependencias. Recursos QA retirados.

La suite general conserva fallos de la base: 2441 unitarias aprobadas/una fallida y 570 integraciones aprobadas/254 fallidas. En una copia de develop sin cambios se reprodujeron el fallo de composición y 255 integraciones fallidas. Comparación final por nombre de prueba: ningún fallo nuevo. No se declara CI global verde ni cierre de la solicitud; detalles y comparación en [verification.json](evidence/CRF-000053/verification.json).


## C-20 / CRF-000055 — actualización local del 1 de diciembre de 2026

| Tarea / responsable | Estado comprobado | Evidencia y siguiente paso |
|---|---|---|
| [CRF-000055](specs/CRF-000055.md), issue #142 / Pablo | Implementación local completa en `feature/CRF-000055-datos-demostracion`, base `origin/develop` `33faacf`. Cinco commits y push autorizados posteriormente por Pablo; publicación a confirmar contra el SHA remoto al entregar. | Paquete ficticio de ocho buses activos (4/2/2), tres grupos, dos plantillas propias sin baño e imagen rotulada; CLI offline y carga programática por APIs, repetición/verificación/reanudación sin sobrescritura. [Evidencias](evidence/CRF-000055/README.md). Carga de demostración reservada para CRF-57; revisión humana y condición formal del CCC pendientes. |

Verificación nueva: 21 unitarias propias y 90 integraciones de Flota aprobadas; nueve escenarios también aprobados en copia QA del backend publicado de CRF-53 (`863b983`), sin integrar su rama. Publicación real de una hoja con cuatro buses y servicios de prueba, con tarifa y programación/traslados válidos. Chrome: inventario de ocho activos, filtros 4/2/2 y detalle con imagen/asientos, 360/1280 px. Lint/formato backend aprobados.

La ejecución `npm test` conserva tres fallos unitarios anteriores (2435 aprobadas), reproducidos en la copia sin modificar de `33faacf`; no alcanza integración general. Las cinco suites dirigidas se ejecutaron separadamente. No se declara CI global verde ni se reutilizan cifras de otras tareas como una ejecución actual. No se cambiaron reglas de producción, dependencias, esquema, endpoints o bases interactivas. La condición de confirmar si el docente pide datos de prueba o regla permanente está documentada como pendiente; el cambio implementa solo datos demo.

Publicación de C-20: la rama remota homónima se creó sobre `54a58c1`, con CRF-53 integrada. Se avanzó directamente la base local conservando los cambios de C-20 y el registro de C-15. Se comprueban nuevamente lint/formato, nueve integraciones de C-20 en modo catálogos y Chrome; cifras originales de 90 integraciones/2435 unitarias conservadas con su base inicial, sin afirmar una nueva ejecución general.
## CRF-000041 / PR #174 — conciliación con develop

Conservados calendario y catálogos de buses al incorporar develop `54a58c1`
sobre `f7055a1`. Catálogo de 45 migraciones, ambas páginas Docker y registros
de ambas ramas preservados. Pasaron 2.446 unitarias, 589 pruebas frontend y
44 integraciones dirigidas, lint y formato. No se repitió toda la integración
después de esta unión; la aprobación humana y CI siguen pendientes.
Evidencia: `docs/evidence/CRF-000041/pr174-resolucion.md`.

### CRF-000048 · Historial de versiones

| Solicitud | Responsable | Estado | Evidencia |
| --- | --- | --- | --- |
| [CRF-000048](specs/CRF-000048.md), issue #159 | Leslie | Implementación local en la rama registrada | Guardado, publicación, consulta por cooperativa y vista de historial. Migración aplicada, revertida y reaplicada en PostgreSQL aislado. |

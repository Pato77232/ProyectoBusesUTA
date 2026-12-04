# Evidencia de CRF-000072

4 de diciembre de 2026. Base `origin/develop` 0122ce7. Rama local `feature/CRF-000072-mejora-frontend`. Implementación asistida por Codex solicitada por Pablo. Sin integración ni revisión humana de la implementación registrada. Issue #211: aprobación y asignación a Pablo registradas por David y comprobadas el 4 de diciembre de 2026.

## Resultado local

- Tema institucional en las 39 entradas HTML: nombre, logo, cabecera, botones principales, superficies y acentos con contraste calculado. Identidad propia para administrador, oficinista y chofer; identidad comercial del viaje en reserva.
- Menú móvil nativo desplegable, Escape y foco; navegación actual subrayada. Búsqueda de escritorio en dos columnas, formularios y controles compartidos, pasos compactos, tarjetas móviles de viajes del chofer y contenedores de tabla accesibles mediante teclado.
- Frontend `npm test`: **703/703**, Node 24.22.3.
- Backend `npm run test:unit`: **2692/2692**, incluida ruta HTTP de identidad y restricción de escritura para DRIVER.
- Lint frontend y backend: **aprobados**.
- Formato de los archivos funcionales modificados: **aprobado**. `npm run format:check` global falla por `migrations/1794440000000-create-places.js`, archivo anterior sin cambios. No se edita una migración existente.
- Backend `npm test` con PostgreSQL 16 aislado (`docker-compose.test.yml`, proyecto `buses-ux-test`): **884/951 integraciones aprobadas, 67 fallidas en 13 suites**. El proceso de arranque real forma parte de las suites ejecutadas.

## Comparación con la base

Se exportó HEAD (0122ce7) a un directorio temporal y se ejecutó la suite original sobre la misma instancia aislada, después de terminar la del cambio. Los 67 casos fallidos reaparecen en la base. No hay nombres de pruebas fallidas exclusivos del cambio.

La primera comparación de la base produjo 81 fallos porque la copia inicial temporal contenía backend pero faltaban los modelos frontend importados por las pruebas de programación. Se completó la copia de frontend y se repitieron las dos suites afectadas (`daily-rotation` y `bus-day-rule`): 16/17 aprobadas; queda el mismo caso de reversión ya fallido en el cambio. No se presenta esa ejecución inicial incompleta como regresión del producto.

Agrupación de los 67 casos compartidos: frecuencias 38, hojas de ruta 19, flota/asientos 6, administradores de cooperativa 3 y reservas 1. Hay fallos de limpieza por claves foráneas, reversiones de migraciones y errores HTTP derivados del estado de esquema. No se alteraron pruebas previas ni se corrigieron módulos fuera del alcance visual.

## Navegador

Chrome headless local. `pantallas.json` conserva mediciones de las 39 entradas a 360 y 1280 px (78 visitas); ningún documento desbordó horizontalmente en los estados alcanzados. Las APIs de estas capturas son **simuladas**. Las vistas que necesitan viajes/asientos o contexto previo muestran sus estados vacíos o de error; estas mediciones no certifican todos sus estados con datos reales.

`browser-check.mjs` es una comprobación reproducible sin dependencias nuevas. Requiere servir frontend en 50964 y Chrome con depuración local en 50968. Comprueba tema de oficinista, chofer y compra a ambos anchos, apertura del menú, Escape, cambio entre dos identidades al navegar, negro legible sobre amarillo y reflujo representativo al ampliar al 200 %. Resultado en `browser-results.json`.

Capturas locales ficticias: `boleteria-movil.jpg`, `reserva-movil.jpg`, `buscador-escritorio.jpg`. En boletería la cabecera mide 134 px a 360 px de ancho, frente a 363 px a 390 px en la revisión inicial.

## Límites y revisión humana

Falta reproducción humana con viajes, boletos y pasajeros reales de prueba, comprobación de todos los estados de tablas/calendarios y revisión de la implementación. Issue #211 asignada a Pablo y aprobación registrada por David comprobadas el 4 de diciembre de 2026. El tema se vuelve a consultar al cargar cada pantalla o al guardar el perfil; no se añade actualización en vivo de pestañas ya abiertas. No se certifica accesibilidad completa por las pruebas representativas. Sin cambios de esquema ni persistencia de identidad en el navegador.

Se reutilizaron temporalmente las dependencias instaladas de otro checkout del mismo proyecto. No se instalaron ni actualizaron paquetes. El enlace temporal de node_modules se retiró al terminar.

## Ejecución local de CRF-000072

Issue #211 verificada con GitHub CLI. Rama renombrada a `feature/CRF-000072-mejora-frontend`; spec y evidencias renombradas al identificador real. Dockerfile publica ahora visual-system.css, omisión detectada al preparar la ejecución.

Sistema en http://127.0.0.1:8083, proyecto Docker `transviaje-frontend-qa-crf72`, construido con el lanzador createRuntime existente y configuración temporal sin archivos .env. Frontend y backend saludables; migraciones de la base nueva completas. CSS y módulo visual responden 200; próximas salidas devuelve lista vacía válida. Cooperativa y cuentas ficticias creadas mediante las APIs. Se comprobó en el navegador el acceso del administrador al panel y el nombre de la cooperativa; el perfil institucional del oficinista y chofer devuelve los colores guardados mediante API real. Base nueva sin viajes de demostración.

El primer intento de reutilizar QA antiguo detectó esquema anterior. Se guardó un respaldo privado de la base y el migrador rechazó su historial sin aplicar cambios. Se restauraron los componentes anteriores de ese entorno y se eligió un proyecto separado. No se reinicializó la base anterior. El nuevo entorno es efímero según docker-compose.frontend-dev.yml; detener/eliminar su contenedor de base descarta sus datos de demostración.

## Demostración solicitada del flujo completo

4 de diciembre de 2026. En el entorno aislado 8083 se prepararon un bus ficticio y frecuencias Ambato–Quito / Quito–Ambato, y se publicó por API una hoja para el 5 de diciembre. Para la preparación se reutilizaron repositorios y el contrato de programación de la prueba sale-demo-smoke, sin cambios de esquema. Se añadió una ilustración explícitamente ficticia del paquete demo existente. Se creó una cuenta cliente de prueba por API y su perfil ficticio mediante la interfaz.

En navegador real, el administrador cambió desde Perfil el principal azul `#123d82` por vino `#7c2455` y el secundario por rosa claro `#fbe4ef`. La pantalla confirmó «Perfil guardado». Tras cerrar sesión e ingresar como oficinista, Comprobantes mostró la cabecera rosa y el botón Actualizar bandeja en vino. Tras entrar como cliente, se eligió Ambato–Quito desde Ver asientos, se cargó el mapa de 42 asientos, se seleccionó uno y se consultó el resumen de USD 4,50. La compra conservó la misma cabecera, acentos y botón Confirmar reserva con el color institucional. Se dejó visible el resumen antes de aceptar o crear la reserva; no se generó una venta ni un comprobante.

La demostración usa API y PostgreSQL reales de la base local efímera. No acredita pagos, emisión de boletos o validación de abordaje. Los cambios de tema se reciben al abrir o recargar una pantalla, sin propagación en vivo a pestañas ya abiertas.

## Commits autorizados

Pablo autorizó expresamente los tres commits y su push a la rama remota del mismo nombre. Backend: `daa608a`; frontend e imagen Docker: `7af00e4`; este documento, la spec y el estado forman el tercer commit. Cada commit referencia docs/specs/CRF-000072.md y la issue #211. La publicación no constituye aprobación humana de la implementación ni integración en develop.

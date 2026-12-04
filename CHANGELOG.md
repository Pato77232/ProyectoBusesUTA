# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/) `MAJOR.MINOR.PATCH`.

## [Unreleased]

## [1.4.0] - 2026-12-04

Versión de entrega que reúne los cambios integrados en `develop` después de la 1.0.0. Las notas detalladas están en `docs/releases/v1.4.0.md`.

### Añadido

- **Hojas de ruta:** el calendario de rutas y reservas es la vista principal; el bus de una ruta se cambia por un bus de reserva del mismo día (CRF-000071, #213).

### Cambiado

- **Hojas de ruta:** el oficinista solo consulta las hojas; crear, guardar, tarifar y publicar quedan para el administrador de la cooperativa (CRF-000071, #213).
- **Hojas de ruta:** se permite un intercambio suelto con un bus de reserva. Se mantiene la regla de un bus por día y la cobertura de todas las posiciones (CRF-000071, #213).
- **Interfaz:** identidad institucional, colores de la cooperativa para personal y viajes, y navegación móvil unificada (CRF-000072, #212).
- **Documentación:** citación académica del software y README renovado (CRF-000070, #209).

### Corregido

- **Publicidad de rutas:** la pantalla usa el encabezado y el menú del panel, los botones tienen el formato del sistema, la confirmación del acuerdo aparece junto al formulario y hay botón de regreso (CRF-000073, #214).

## [1.0.0] - 2026-12-04

Versión de cierre del sistema. Desde aquí la API `/api/v1` se considera estable; las correcciones posteriores se publican como versiones PATCH.

### Añadido

- **Chofer:** rol `DRIVER` con sus viajes asignados, inicio y fin del viaje, validación del QR al abordar, hoja de pasajeros, venta a bordo en efectivo sin datos personales y reporte imprimible del viaje (CRF-000030, #205).
- **Abordaje:** el oficinista y el administrador de la cooperativa validan el QR del boleto al abordar (CRF-000069, #200).
- **Boletos:** agregar el boleto a Google Wallet (CRF-000033, #197).
- **Hojas de ruta:** cobertura del calendario (CRF-000041, #174), calendario editable (CRF-000042, #184), una frecuencia por bus y día (CRF-000043, #203), permisos por rol (CRF-000044, #201) e historial de versiones (CRF-000048, #196).
- **Frecuencias:** vinculadas al grupo de buses (CRF-000040, #168); paradas intermedias desde el catálogo (CRF-000046, #192) y casilla para viajes con paradas (CRF-000047, #194); catálogo de provincias y cantones (CRF-000045, #180).
- **Flota:** estado activo o inactivo de los buses (CRF-000001, #162); tipos de asiento configurables (CRF-000050, #163); editor visual de plantillas (CRF-000051, #164) y su panel (CRF-000052, #169); catálogos de marcas y datos (CRF-000053, #177); validación de la placa (CRF-000054, #170); listado y filtros (CRF-000056, #167).
- **Cooperativas:** alta conjunta con su administrador (CRF-000012, #165); gestión completa (CRF-000059, #182); perfil e identidad visual (CRF-000060, #186); exportación a CSV (CRF-000067, #173); actualización del logo (CRF-000066).
- **Búsqueda pública:** buscador en la página de inicio (CRF-000058, #178), selectores con búsqueda (CRF-000061, #187), identidad de la cooperativa (CRF-000062, #188), jerarquía visual (CRF-000063, #175), detalle desplegable del bus (CRF-000064, #189) y publicidad pagada de rutas destacadas (CRF-000065, #204).
- **Venta:** asientos VIP diferenciados (CRF-000022, #172) y autocompletar los datos del pasajero (CRF-000023, #190).
- **Demostración:** datos de flota de demostración (CRF-000055, #179) y su carga en el entorno de demostración (CRF-000057, #202); verificación de la venta para la demostración (CRF-000024, #191).

### Cambiado

- Validaciones de los formularios en la interfaz y el servidor (CRF-000011, #166).
- Organización del contenido, la interfaz y la experiencia de usuario (CRF-000025, #193); redacción y ortografía de la aplicación (CRF-000032, #199).

### Integrado

- Las correcciones publicadas en 0.2.2 (CRF-000068, #183) y 0.2.3 (CRF-000049, #185) quedan incluidas en esta versión.

## [0.2.3] - 2026-12-02

### Corregido

- **Hojas de ruta:** sustitución de un bus averiado en la hoja de ruta vigente (hotfix CRF-000049, #176).

## [0.2.2] - 2026-12-01

### Corregido

- **Búsqueda de viajes:** el buscador vuelve a mostrar los viajes publicados; se revierte el filtro introducido en el simulacro de emergencia CRF-000068 (#171).

## [0.2.1] - 2026-11-05

### Añadido

- **Autenticación:** cerrar sesión y cambiar de cuenta (#115).
- **Infraestructura web:** menú de operaciones para cooperativas (#115).
- **Reservas:** preparación del consumo de espacios accesibles (#112).

## [0.2.0] - 2026-11-05

Segunda versión entregada.

### Añadido

- **Boletos:** un boleto por pasajero con código QR opaco (sin datos personales) para cada reserva vendida; página «Mis boletos» imprimible y enlace desde Reservas (#103).
- **Correo:** recuperación de contraseña con enlace de un uso y revocación de sesiones (#97); el puerto SMTP admite un adjunto PNG (#104).
- **Autenticación:** pantalla de registro de clientes (#95); pantallas administrativas de cooperativas, administradores y oficinistas (#101); acceso verificado de invitados por correo y vínculo con sus reservas (#107).
- **Flota:** listado y detalle de buses de la cooperativa (#99).
- **Reservas:** lectura de ventas para boletos (#98); solicitud y acreditación web de beneficios (#106); historial web de reservas propias (#108); contactos de pasajeros y responsables para entregar boletos (#109).
- **Infraestructura:** diagnóstico de migraciones y verificación del recorrido de ciclos y búsqueda (#105).
- **Documentación:** política académica conciliada (#96); contratos de venta accesible (#100, #102), venta en caja (#110) y corrección de comprobantes (#111).

### Corregido

- El catálogo de migraciones quedó desordenado y con marcas repetidas al integrar #107, y el migrador rechazaba el arranque. Se renumeran las migraciones de invitado sin cambiar su SQL (INTEG-02).

### Errores académicos

- Ninguno, como en 0.1.x.

## [0.1.1] - 2026-11-04

### Corregido

- El backend no arrancaba: el merge `26d0c7e` duplicó la composición de Pagos en `server.js` (`SyntaxError: Identifier 'payments' has already been declared`). Se retira el bloque duplicado, junto con la fila de estado y la línea de la spec INTEG-01 que también se duplicaron.

## [0.1.0] - 2026-11-04

Primera versión entregada. Detalle, recorrido y limitaciones: [docs/releases/v0.1.0.md](docs/releases/v0.1.0.md).

### Añadido

- **Autenticación:** registro e inicio de sesión con cookies de sesión y CSRF; administrador inicial; administrador de cooperativa; alta de oficinistas (CLERK).
- **Flota:** grupos de buses; catálogo de plantillas de asientos; registro de buses con fotografías persistentes, asientos NORMAL/VIP, posiciones no ofrecidas y espacios accesibles identificados; inmutabilidad de los asientos registrados; inventario de asientos por bus.
- **Frecuencias:** alta con origen, destino y hora inmutables, y resolución ANT; paradas y precios por tramo; consulta y cambio de estado web; desactivación protegida ante compromisos.
- **Hojas de ruta:** borradores, programación multifrecuencia, tarifario congelado al publicar, publicación y renovación de ciclos, auditoría de modificaciones, viajes comerciales con inventario congelado y consulta de ocupaciones.
- **Búsqueda pública:** viajes por tramo y fecha, con pantalla pública.
- **Reservas:** disponibilidad real por tramo; cotización con VIP y beneficios (tercera edad, menor de edad y discapacidad) acreditados manualmente por CLERK; creación idempotente con plazo configurable para el comprobante; expiración programada; historial propio; acceso de invitado de un solo uso.
- **Pagos:** carga autorizada de comprobantes con procedencia; bandeja de revisión; aprobación que confirma la venta real; rechazo con justificación obligatoria que libera el asiento.
- **Infraestructura:** Docker Compose con PostgreSQL y Nginx; catálogo validado de migraciones; configuración SMTP segura; cliente HTTP compartido del frontend.
- **Documentación:** guías generales actualizadas; README limitado a las guías principales.

### Corregido

- El catálogo de migraciones vuelve a incluir procedencia de comprobantes, renovación y totales comerciales.
- Conexiones perdidas al integrar: historial, rechazo de comprobantes, confirmador real de venta, canje de invitado, creación comercial, carga autorizada y composición real del servidor.

### Errores académicos

- Ninguno: por decisión de Edwin del 4 de noviembre de 2026, esta versión no incluye errores inducidos.

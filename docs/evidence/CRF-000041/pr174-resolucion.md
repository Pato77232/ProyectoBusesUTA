# PR #174 — resolución de conflictos con develop

Fecha: 1 de diciembre de 2026. Rama: feature/CRF-000041-cobertura-hoja-ruta.
Unión iniciada por David: f7055a1 con origin/develop 54a58c1.

Se conservaron ambos registros y ambas páginas del contenedor. El catálogo
contiene 45 migraciones, con bus-catalogs antes de daily-route-rotation.
Ambas conservan sus nombres completos y su contenido; el migrador instalado
ordena prefijos iguales por nombre. No se renombraron migraciones aplicadas
ni se relajó la exigencia de historial ordenado. Un historial que ya contenga
daily-route-rotation sin bus-catalogs requiere una transición acordada aparte;
no se reescribe su historial ni se eliminan datos automáticamente.

Se conservó la reversión de tipos por nombre, se retiró un import duplicado de
la unión automática y se adaptó la prueba de catálogos para comprobar su propia
migración y su protección de datos aunque existan migraciones posteriores.

Verificación real: 2.446 unitarias (141 suites), 589 pruebas frontend y 44
integraciones dirigidas (4 suites) aprobadas. Lint backend/frontend y formato
backend aprobados. Integraciones: catálogo histórico, migración de catálogos,
tipos de asientos y calendario diario. PostgreSQL 16.13 efímero, Node 24.22.2,
sin leer .env ni utilizar bases interactivas. No se repitió la integración
completa, Chrome ni la construcción de la imagen Docker en esta conciliación.
La regresión completa documentada anteriormente corresponde a la versión previa
a incorporar CRF-000053, y no se atribuye a esta unión.

Sin marcadores ni archivos sin resolver. Merge preparado en el índice; Codex
no creó el commit ni ejecutó push. Revisión humana y CI de la PR pendientes.

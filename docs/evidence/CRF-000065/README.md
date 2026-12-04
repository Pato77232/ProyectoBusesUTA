# Evidencia local CRF-000065

3 de diciembre de 2026. Rama `feature/CRF-000065-publicidad-rutas-destacadas`, base local `f581359`. Commits locales autorizados por Pablo; sin push. La aprobación del CCC corresponde a la CRF; no consta revisión humana de la implementación.

## Verificación actual

- Backend: lint aprobado; 155 suites unitarias y 2586 pruebas aprobadas después de los ajustes finales de código y numeración.
- PostgreSQL 16 aislado: 5 suites dirigidas y 27 pruebas aprobadas (`advertising`, identidad pública de búsqueda y catálogo de migraciones). Incluyen servidor real, roles y CSRF, selección de viajes publicados con geografía, rechazo de entrada manual/viaje inexistente, activación, búsqueda patrocinada, concurrencia, aislamiento, reducción, reutilización, vencimiento y prioridad antes del límite de 100 candidatos.
- Pagos: 4/4 pruebas de `real-sale-confirmation.http.test.js` aprobadas después de añadir publicidad a su limpieza de datos.
- Frontend: lint y 643 pruebas aprobadas.
- Formato global: falla en `backend/migrations/1794440000000-create-places.js`, archivo anterior fuera del alcance. Se revisó por separado el formato de los archivos de producción cambiados.
- `git diff --check`: aprobado.

## Regresión completa y comparación con la base

Se ejecutó `npm test` contra bases efímeras separadas, protegidas por `NODE_ENV=test` y sufijo `_test`:

| Ejecución | Suites de integración | Pruebas de integración |
|---|---|---|
| Base `f581359` sin este trabajo | 11 fallidas, 77 aprobadas | 60 fallidas, 829 aprobadas |
| Rama con publicidad, antes del último ajuste de fixture | 12 fallidas, 79 aprobadas | 64 fallidas, 828 aprobadas |

Los 60 nombres de pruebas fallidas de la base también aparecen en la rama. Las cuatro adicionales son las de Pagos que ya pasaron al corregir su TRUNCATE. No se repitió toda la suite después de esa corrección; no se afirma regresión global aprobada. [Comparación reproducida](comparacion-regresion.json).

Los ajustes de fixtures agregan las nuevas tablas referenciadas al TRUNCATE existente y las nuevas tablas esperadas al catálogo. No se eliminaron aserciones ni se añadieron CASCADE o excepciones a los guards.

## Demostración observada

Entorno Docker separado `transviaje-frontend-qa-crf65-demo`, puerto 8083, datos ficticios del 4 de diciembre de 2026:

1. Administrador general registra/consulta cupo por cooperativa.
2. Cooperativa selecciona un viaje completo mostrando provincia y cantón en ambos extremos; la activación aumenta el uso del cupo y ofrece desactivación.
3. Búsqueda Ambato–Latacunga: Cooperativa Demo patrocinada a las 09:00 antes de Viajes Andinos Demo sin patrocinio a las 07:00; etiqueta visible.
4. Se inspeccionó el selector y la lista a 360 px. No se declara verificación completa de teclado, zoom 200 % ni revisión por otra persona.

La demo conserva el historial de migraciones usado antes de renumerar los archivos locales. Sigue sirviendo para observar el flujo; para volver a migrarla se debe recrear únicamente ese entorno efímero y cargar otra vez sus datos de ejemplo. No ejecutar el migrador nuevo sobre ese historial antiguo.

## Estado remoto y revisión previa a integración

Fetch comprobado: `origin/develop` avanzó a `96b4afc`. PR #193 y #195 están integradas. No se ejecutó merge ni rebase. Se renumeraron las migraciones locales a 179458/179459/179460 para no ocupar números ya usados en develop y permitir agregarlas después de su historial.

La comparación textual, sin modificar ramas, detectó coincidencias/conflictos en catálogo y pruebas de migraciones, un fixture de hojas de ruta, Dockerfile, Cooperativas y estado del proyecto. [Detalle](coincidencias-remotas.json). La compatibilidad con el develop nuevo queda pendiente de conciliación y pruebas antes de integrar.

[División de commits propuesta](commits-propuestos.md). Los cambios se guardaron en los cuatro commits autorizados; no se declara el cambio listo para integrar en develop.

## Conciliación para publicar la rama

Por la petición de Pablo de publicar en la rama del mismo nombre, se integró `origin/feature/CRF-000065-publicidad-rutas-destacadas` en `96b4afc`, conservando los cuatro commits locales. Los conflictos se resolvieron manteniendo ambos catálogos de migraciones, los menús remotos y el acceso a publicidad, las copias de Docker, ambas secciones del estado y las tablas de limpieza de los dos lados.

Después de conciliar: lint backend/frontend aprobado; 158 suites unitarias, 2614 pruebas aprobadas; frontend 668/668; PostgreSQL aislado, 5 suites dirigidas y 27/27 aprobadas (publicidad, identidad de búsqueda y migraciones). No se repitió la integración global ni se afirma que todos sus fallos heredados estén resueltos. La conciliación es con la rama remota solicitada en 96b4afc, no con los commits posteriores de develop.

## Resolución con develop fc26dd7 — PR #204

Se integró `origin/develop` fc26dd7 por petición de Pablo. Se conservaron los registros de ambas CRF y la regla C-05 de una frecuencia por bus y día. El catálogo ahora contiene 59 migraciones. Para conservar el historial de develop como prefijo exacto se renombraron, sin cambiar su contenido, las migraciones de publicidad a 1794590000000 (contratos), 1794600000000 (referencia) y 1794610000000 (rutas planificadas). Los historiales efímeros de demostración que ya usaron nombres anteriores deben recrearse; no se reescribe su historial manualmente.

Verificación posterior: lint backend/frontend aprobado; 160 suites y 2624 unitarias backend aprobadas; frontend 675/675; PostgreSQL aislado, 6 suites y 35 integraciones aprobadas, incluyendo publicidad, identidad de búsqueda, catálogo y C-05. Se añadió una prueba que instala el prefijo de develop hasta C-05 y verifica que las tres migraciones de publicidad se añaden conservando los IDs y nombres anteriores. `git diff --check` aprobado. El formato global sigue señalando la migración preexistente 1794440000000-create-places.js. No se repitió la integración global ni se declara CI global aprobada.

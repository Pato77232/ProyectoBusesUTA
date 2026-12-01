# Integración de develop — 29 de noviembre de 2026

Se integró `origin/develop` (`ca81f98`) en la rama `feature/CRF-000050-gestionar-tipos-personalizados-de-asientos`, partiendo de `34b1ced`, por solicitud de Pablo de resolver conflictos, crear un commit y hacer push. No corresponde a fusionar la funcionalidad hacia develop ni a abrir una PR.

## Resoluciones

Se resolvieron ocho conflictos: catálogo de migraciones, prueba unitaria de dicho catálogo, prueba de contacto de reserva invitada, Dockerfile y package.json del frontend, navegación de operaciones, página de reservas y estilos compartidos. Se conservaron las funcionalidades entrantes de caja, buses activos/inactivos, grupos, navegación y boletos junto con el catálogo y editor de tipos configurables.

Reservas conserva el mapa físico por pisos de develop y muestra el nombre/color congelados del tipo. Dos pruebas adicionales verifican la conservación de esos datos y del estado de ocupación al combinar el mapa, y el rechazo de una categoría tarifaria contradictoria.

La migración de tipos se renumeró de `1794370000000` a `1794390000000`: develop ya utiliza `1794370000000` para caja y `1794380000000` para estado operativo del bus. Se compararon los archivos: el contenido de la migración de tipos no cambió y ambas migraciones de develop permanecen idénticas a su origen. El catálogo contiene 41 migraciones.

## Validación

| Comprobación | Resultado |
|---|---|
| Backend lint y formato | Aprobados |
| Backend suite completa, unitarias | 2.278 pruebas; 133 suites aprobadas |
| Backend suite completa, integración | 772 pruebas; 76 suites aprobadas |
| Regresión adicional de actualización desde develop | 1 prueba aprobada en base independiente |
| Frontend lint y suite completa | Aprobados; 504 pruebas |
| Construcción y Chrome real en stack QA | Catálogo, editor y alta real aprobados; capturas 360/1280 generadas |

La regresión adicional aplica las 40 migraciones de develop, crea un bus inactivo con asientos, ejecuta el migrador real y comprueba que agrega solo la migración de tipos, preservando exactamente buses y asientos. Verifica también reversión y reaplicación, manteniendo las 40 migraciones previas. Se ejecutó separadamente de la suite completa; no se suma a sus 772 pruebas. Backend bajo Node 24.21.0 y PostgreSQL aislado. Las verificaciones usan bases desechables y no modifican la instancia interactiva.

## Base local con la numeración anterior

La instancia interactiva del puerto 8082 conserva la migración antigua de esta rama ya aplicada. No se actualizó ese stack durante esta integración ni se modificaron sus datos o historial. Antes de actualizar una base que ya aplicó `1794370000000-cooperative-seat-types`, debe reconciliarse de forma explícita y no destructiva su historial con la nueva secuencia; no se debe resetear la base, editar el historial a ciegas ni desactivar las protecciones del migrador. La prueba de actualización documentada cubre una base procedente de develop, no esa reconciliación pendiente.

La revisión humana, la PR hacia develop, la decisión del CCC sobre los módulos registrados fuera de alcance y el despliegue externo no se declaran aprobados con estas pruebas.

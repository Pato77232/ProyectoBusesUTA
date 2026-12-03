# Evidencia de CRF-000043 — C-05 · Una frecuencia por bus y día

Fecha: 3 de diciembre de 2026. Rama `feature/CRF-000043-una-frecuencia-por-bus-dia`, base `develop`
`96b4afc`. Datos ficticios en PostgreSQL aislado.

## Resultados

| Prueba | Resultado |
|---|---|
| Unitarias backend | 2.612/2.612 (incluye `assert-one-frequency-per-bus-day.test.js`, 6) |
| Integración C-05 (`tests/integration/route-sheets/bus-day-rule.test.js`) | 5/5 |
| Frontend | 674/674 (incluye `tests/route-sheets/bus-day-rule.test.js`, 6) |
| Lint y formato de los archivos cambiados | Sin errores |

Integración de todo `tests/integration/route-sheets` y del catálogo de migraciones: las mismas
4 suites fallan también en `develop` `96b4afc` sin este cambio (`commercial-trips`,
`daily-rotation`, `route-sheet-modification-logs.http`, `route-sheet-routes`). Son pruebas que
llaman `runMigration('down')` o dependen de la última migración del catálogo; no son defectos
introducidos por C-05.

## Verificación en navegador (Chrome, API y PostgreSQL reales)

Cooperativa con 4 buses y dos frecuencias: Ambato → Quito 07:00 y Quito → Ambato 23:00 (llega
02:00 del día siguiente).

1. **Salida nocturna (criterio 2).** El calendario muestra «Quito → Ambato · 23:00» en las
   columnas de su fecha de salida (2030-01-01 a 2030-01-04). `calendario-salida-nocturna.jpg`
2. **Intercambio y su motivo (criterios 1, 3 y 4).** Al elegir la Unidad 2 para Ambato → Quito
   del 2030-01-02, la pantalla intercambia las dos celdas de ese día y explica: «Intercambio del
   2030-01-02: la unidad 2 pasa a «Ambato → Quito · 07:00» y la unidad 4 a «Descanso 1 · día
   completo». Un bus solo puede cubrir una frecuencia o un descanso por día…». Nunca quedan dos
   celdas con la misma unidad el mismo día. `intercambio-mensaje.jpg`
3. **Revalidación al guardar (criterio 4).** Guardar con ese intercambio suelto se rechaza: «Revisa
   los intercambios: cada bus debe ocupar una posición al día y pasar una sola vez por cada fila
   durante el ciclo» (regla de C-03). `intercambio-sin-compensar-rechazado.jpg`
4. **Intercambio compensado guardado (criterio 3).** Repitiendo el intercambio de las mismas
   unidades el 2030-01-04, el borrador se guarda («Programación guardada y confirmada») y se
   recarga con los cambios. `intercambio-compensado-guardado.jpg`

El rechazo de dos frecuencias del mismo bus el mismo día con su motivo (criterio 1) se verifica en
la integración: `409 ROUTE_BUS_DAY_CONFLICT` «Un bus solo puede cubrir una frecuencia por día: el
2030-01-01 tendría salidas a las 07:00 y a las 23:00. Intercambia la unidad con otra celda de ese
día.», sin escritura. El respaldo en la base (`route_rotation_bus_day_unique`, `23505`) rechaza la
misma situación escrita sin pasar por el dominio y acepta un intercambio de dos filas en una
transacción. La migración se revierte y se vuelve a aplicar sin tocar las hojas.

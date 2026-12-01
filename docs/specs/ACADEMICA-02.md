# ACADEMICA-02: Simulacro de hotfix del buscador de viajes (DI-SEARCH-01)

- **ID local:** ACADEMICA-02. Defecto inducido **DI-SEARCH-01**.
- **Solicitud de cambio:** CRF-000068 (A-06), issue [#160](https://github.com/Pato77232/ProyectoBusesUTA/issues/160). Tipo ITIL: Emergencia (simulacro).
- **Solicitante y responsable del defecto:** Edwin. **Responsable del hotfix:** Shirley. **Prueba y revisa:** Leslie, según el cruce de la guía de implementación.
- **Condiciones del CCC (David):** ejecutarlo como simulacro en el entorno de pruebas, sin tocar producción, y publicar el hotfix con el tag `v0.2.2`.
- **Estado del defecto:** **introducido** el 30/11/2026 en el commit `77d5dd4` (`77d5dd4b3436b9f1c2626c847778bc124d0b7f1d`), solo en esta rama aislada de pruebas. Autorizado por David (CCC), que eligió la opción A (simulacro con revert desde la rama del simulacro); Edwin comunicó la aprobación el 30/11/2026 y queda pendiente su registro textual en el expediente de CRF-000068. Ver [errores-inducidos.md](../errores-inducidos.md).
- **Rama del simulacro:** `feature/CRF-000068-simulacro-busqueda`, creada desde `main` (`12b5f05`). El defecto nunca entra en `main`.

## 1. Propósito académico

Ejercitar el procedimiento de cambio de emergencia de punta a punta: detectar una caída del buscador, abrir una rama `hotfix/`, revertir el commit que la causó, verificar, publicar el tag y documentar cada paso en el Sistema de Control de Cambios.

## 2. Regla afectada

- **Comportamiento correcto (SEARCH-01 y SEARCH-02):** la búsqueda pública y las próximas salidas muestran los viajes de hojas de ruta publicadas.
- **Desviación deliberada:** el filtro de hojas publicadas usa un valor de estado inexistente. La consulta falla y la API responde 503.

## 3. Defecto exacto

Un solo commit cambia las dos consultas de `backend/src/modules/route-sheets/infrastructure/create-public-trip-search.js`:

```diff
-      WHERE s.status='PUBLISHED' AND a.position<b.position
+      WHERE s.status='PUBLISH' AND a.position<b.position
...
-      WHERE s.status='PUBLISHED' AND t.departure_at>clock_timestamp()
+      WHERE s.status='PUBLISH' AND t.departure_at>clock_timestamp()
```

`route_sheets.status` es del tipo enumerado `route_sheet_status`; `'PUBLISH'` no es un valor válido, así que PostgreSQL rechaza la consulta.

Mensaje del commit de introducción, para que el hotfix lo identifique:

```text
fix(search): simplifica el filtro de hojas publicadas

DI-SEARCH-01 · simulacro CRF-000068. Defecto inducido autorizado en ACADEMICA-02.
```

## 4. Alcance e impacto

- **Afectado:** `GET /api/v1/trips/search` y `GET /api/v1/trips/upcoming` responden 503. En «Buscar viajes» aparece «No se pudo comprobar la oferta. Revisa los datos y vuelve a buscar.» y en próximas salidas «No se pudieron consultar las próximas salidas. Pulsa «Actualizar».». Sin búsqueda no se puede iniciar una compra en línea.
- **Sigue funcionando:** inicio de sesión, flota, frecuencias, hojas de ruta, boletería por enlace directo a una reserva existente, comprobantes y boletos ya emitidos.
- **Datos:** el defecto no escribe ni borra nada; revertirlo restablece el servicio sin migraciones.

## 5. Pasos y datos para reproducirlo

1. Entorno de pruebas (QA local con Docker) desde la rama del simulacro **sin** el commit del defecto.
2. Datos: una cooperativa con un grupo, un bus activo, una frecuencia Ambato → Quito y una hoja de ruta **publicada** con salida en una fecha futura.
3. Buscar viajes Ambato → Quito en esa fecha: aparece el viaje. Guardar la captura «antes».
4. Aplicar el commit DI-SEARCH-01 y reconstruir: `docker compose up -d --build backend`.
5. Repetir la búsqueda: aparece el mensaje de error y no hay viajes; la portada no muestra próximas salidas. Guardar la captura «después» y la respuesta 503 de la API.

## 6. Prueba que lo evidencia

`backend/tests/integration/route-sheets/trip-queries.test.js` con PostgreSQL aislado:

| Versión | Resultado |
|---|---|
| Sin el defecto (`12b5f05`) | 8 de 8 superadas |
| Con DI-SEARCH-01 | **2 fallidas**, 6 superadas: «búsqueda nocturna usa la fecha local de cada embarque y su tarifa explícita» y «SEARCH-02: próximas salidas listan el recorrido completo por fecha y cooperativa» (esperado 200, recibido 503) |

Comprobado el 29 de noviembre de 2026 aplicando el cambio sin commitearlo y revirtiéndolo después. Las pruebas no se modifican: deben fallar con el defecto y volver a pasar con el hotfix.

## 7. Hotfix esperado (Shirley)

1. Rama `hotfix/CRF-000068-…` desde la punta de la rama del simulacro **con** el defecto (no desde `main`, que no lo contiene).
2. `git revert <hash del commit DI-SEARCH-01>`: el commit revertido queda identificado (criterio 3).
3. Verificar: la prueba de la §6 vuelve a 8 de 8, la búsqueda muestra el viaje y se completa una compra en línea en QA (criterios 1 y 2).
4. Tag `v0.2.2`: pendiente de que el CCC confirme si se publica sobre el commit del revert en esta rama de QA o si se retira la condición, porque `main` no cambia.
5. Registrar en el expediente las evidencias de antes y después.

## 8. Registro

| Fecha | Estado | Evidencia |
|---|---|---|
| 29/11/2026 | Propuesto | Esta spec; reproducción comprobada sin commit |
| 30/11/2026 | Autorizado | David (CCC) eligió la opción A, comunicada por Edwin; pendiente de registro textual en el expediente |
| 30/11/2026 | Introducido | `77d5dd4b3436b9f1c2626c847778bc124d0b7f1d` · `trip-queries`: 2 fallidas y 6 superadas con el defecto; 8 de 8 con el cambio revertido (sin commit) |
| — | Corregido | Hash del revert, tag `v0.2.2` |

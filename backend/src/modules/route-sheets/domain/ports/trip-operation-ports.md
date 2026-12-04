# Puerto de operación de viajes (CRF-000030)

`tripOperationRepository`, implementado por `infrastructure/repositories/pg-trip-operation-repository.js`. Todas las operaciones reciben el `cooperativeId` de la sesión.

| Método | Contrato |
|---|---|
| `listRouteSheetTrips({ routeSheetId, cooperativeId })` | Viajes publicados de la hoja con recorrido, bus vigente, chofer y operación. |
| `listDrivers(cooperativeId)` | Usuarios `DRIVER` de la cooperativa: `{ id, email }`. |
| `findTrip({ tripId, cooperativeId })` | El viaje o `null` si no es de la cooperativa. |
| `listDriverTrips({ cooperativeId, driverId, since })` | Viajes asignados al chofer que llegan desde `since`, más los que siguen en curso. |
| `assignDriver({ tripId, cooperativeId, driverId, assignedBy })` | `false` si el chofer no es `DRIVER` de la cooperativa o el viaje ya se inició. |
| `unassignDriver({ tripId, cooperativeId })` | Retira el chofer de un viaje sin iniciar. |
| `startTrip({ tripId, cooperativeId, driverId, startedAt })` | `false` si el viaje ya tenía inicio o el chofer no es el asignado. |
| `finishTrip({ tripId, cooperativeId, driverId, finishedAt })` | `false` si no estaba en curso. |

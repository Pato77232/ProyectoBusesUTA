# FLEET-11: Estado activo o inactivo de los buses

- **ID local:** FLEET-11.
- **Solicitud de cambio:** CRF-000001 (C-01) del Sistema de Control de Cambios; issue [#123](https://github.com/Pato77232/ProyectoBusesUTA/issues/123).
- **Tipo ITIL / prioridad:** Normal · Alta. Modificación de tipo adición.
- **Módulos autorizados:** Buses y plantillas de asientos (`fleet`), Hojas de ruta (`route-sheets`).
- **Responsable:** Edwin. **Prueba y revisa:** Pablo, según el cruce de la guía de implementación.
- **Rama:** `feature/CRF-000001-estado-buses`, creada desde `develop` por el sistema de control de cambios; PR hacia `main`.
- **Specs relacionadas:** FLEET-04 (consultas de Fleet para route-sheets), FLEET-09, FLEET-10 (inventario), ROUTE-SHEETS-04 y ROUTE-SHEETS-06.

## 1. Objetivo

Que el administrador de la cooperativa pueda retirar temporalmente una unidad (mantenimiento, avería o baja) sin eliminarla, y que la programación de hojas de ruta solo use unidades activas.

## 2. Reglas de negocio

- **RN-01 / RN-02:** solo `COOPERATIVE_ADMIN` cambia el estado, y solo de buses de su cooperativa, tomada de la identidad autenticada.
- **RN-12:** la configuración de una hoja ya establecida no cambia. Inactivar un bus no altera hojas publicadas, viajes, reservas ni boletos.
- **RN-30–32:** la programación, su publicación y la renovación de ciclos solo pueden usar buses activos.

## 3. Alcance

**Incluye:**

- Migración `buses.status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE'))`. Los buses existentes quedan activos.
- Caso de uso y `PATCH /api/v1/buses/:busId/status` con cuerpo `{ "status": "ACTIVE" | "INACTIVE" }`.
- `status` en la lista y la ficha del inventario, y en los resúmenes que Fleet entrega a route-sheets.
- Route-sheets: el editor solo ofrece buses activos; guardar, publicar o renovar una programación con un bus inactivo responde 409 con un mensaje claro. Lo mismo al añadir asignaciones por la ruta antigua; un día de parada de un bus inactivo se sigue admitiendo, porque no lo pone en servicio.
- Frontend `buses.html`: estado visible en la lista y en la ficha, y botón Activar o Inactivar con confirmación en la propia página.

**No incluye:**

- Eliminar buses ni editar sus demás datos.
- Cambiar hojas ya publicadas, viajes vendidos o la búsqueda pública.
- Registrar el motivo del retiro o su historial (no lo piden los criterios).

## 4. Decisión sobre hojas ya publicadas

El criterio 4 exige que inactivar no borre historial ni boletos. Por eso inactivar **se permite** aunque la unidad tenga viajes publicados: esos viajes se conservan y el administrador debe reemplazar la unidad en la siguiente hoja. La confirmación de la pantalla lo avisa. Se registra como actividad en el expediente para que el CCC la revise.

## 5. Endpoint

| Método | Ruta | Rol | Respuestas |
|---|---|---|---|
| PATCH | `/api/v1/buses/:busId/status` | `COOPERATIVE_ADMIN` + CSRF | 200 `{ bus: { id, status } }`; 400 `BUS_STATUS_INVALID`; 401; 403; 404 `BUS_NOT_FOUND` (inexistente, malformado o de otra cooperativa) |

Repetir el mismo estado es idempotente y responde 200. `updated_at` se actualiza solo si el estado cambia.

## 6. Criterios de aceptación (CRF-000001)

- [ ] El administrador de la cooperativa puede activar e inactivar un bus desde la flota.
- [ ] El listado de la flota muestra el estado de cada unidad.
- [ ] Un bus inactivo no aparece como opción al programar viajes ni en la generación de la hoja de ruta.
- [ ] Inactivar un bus no borra su historial de viajes ni sus boletos vendidos.

## 7. Casos borde

- Bus de otra cooperativa o identificador malformado: 404 igual que inexistente.
- Estado distinto de `ACTIVE`/`INACTIVE`, campos extra o cuerpo ausente: 400.
- Un borrador ya guardado con un bus que luego se inactiva: el editor lo muestra marcado como inactivo y el guardado o la publicación se rechazan hasta reemplazarlo.
- Consultas de viajes existentes (`findById` para un viaje ya creado) siguen viendo el bus inactivo: no se rompe el historial.

## 8. Pruebas

- Unitarias: caso de uso (rol, tenant, estado válido, idempotencia), rechazo de bus inactivo en `prepare-route-programming`, filtro del editor.
- Integración PostgreSQL: migración (valor por defecto, CHECK, `down`), PATCH con sesión real, aislamiento entre cooperativas, lista y ficha con `status`, guardado de programación con bus inactivo → 409, boletos y viajes intactos tras inactivar.
- Frontend: lista y ficha con el estado, confirmación, mensajes de error y opciones del editor sin buses inactivos.

## 9. Evidencia (29 de noviembre de 2026)

- Backend: lint y formato limpios; **2257** unitarias (20 nuevas) y **760** de integración con PostgreSQL aislado (10 nuevas en `bus-status.http.test.js`).
- Frontend: **489** pruebas (9 nuevas en `tests/fleet/bus-status.test.js`) y lint limpio.
- Pruebas existentes ajustadas al contrato nuevo, marcadas con «FLEET-11»:
  - `bus-queries.test.js` y `bus-admin-queries.repository.test.js`: los resúmenes incluyen `status: 'ACTIVE'`.
  - `migration-catalog.test.js`: los buses de una base anterior deben quedar `ACTIVE` tras actualizar; la columna nueva se excluye después de comprobarlo.
  - `guest-booking-contact.test.js`: revierte las migraciones posteriores por nombre en lugar de contarlas; la negativa a revertir con reservas de invitado (P0001) se sigue exigiendo.
- Pendiente: prueba y revisión de Pablo en el sistema de control de cambios.

# TENANTS-02: Alta conjunta de cooperativa y administrador

- **ID local:** TENANTS-02. Sustituye el alta aislada de [TENANTS-01](TENANTS-01.md).
- **Solicitud de cambio:** CRF-000012 (C-12), issue [#134](https://github.com/Pato77232/ProyectoBusesUTA/issues/134). Tipo ITIL Normal · prioridad Alta.
- **Módulos autorizados:** Cooperativas (`tenants`) y Autenticación y usuarios (`auth`).
- **Responsable:** Edwin. **Prueba y revisa:** Pablo, según el cruce de la guía de implementación.
- **Rama:** `feature/CRF-000012-alta-cooperativa`, creada desde `develop` (`ca81f98`).
- **Decisión de Edwin (30/11/2026):** retirar el alta de una cooperativa sin administrador. La misma ruta pasa a exigir ambos.

## 1. Objetivo

Que una cooperativa siempre se cree junto con su administrador principal, en un único flujo de dos pantallas, y que el servidor lo garantice en una sola transacción.

## 2. Reglas de negocio

- **RN-01 / RN-03:** solo `SYSTEM_ADMIN`, con sesión vigente y CSRF, da de alta cooperativas y su administrador principal.
- **RN-02:** el administrador queda ligado a la cooperativa creada por el servidor; el cuerpo no elige cooperativa, rol ni identificadores.

## 3. Alcance

**Incluye:**

- `POST /api/v1/cooperatives` con cuerpo `{ cooperative: {...}, admin: { email, password } }`. Crea ambos en una transacción; si cualquiera falla, no queda ninguno.
- Puerto `cooperativeAdminAccounts` en la API pública de `auth` (`prepare` valida y cifra la contraseña antes de la transacción; `insert` crea la cuenta con el ejecutor de la transacción). `tenants` no importa capas internas de `auth`.
- Pantalla `cooperativas.html` en dos pasos: datos de la cooperativa → **Siguiente** (solo si son válidos) → cuenta del administrador con contraseña y confirmación → **Registrar cooperativa y administrador**. Se puede volver al paso 1 sin perder los datos.

**Se conserva:** `POST /api/v1/cooperatives/:id/admins` para añadir otro administrador a una cooperativa existente, y el listado.

**No incluye:** editar o desactivar cooperativas, validación del dígito verificador del RUC (C-11) ni cambios de esquema.

## 4. Contrato

| Respuesta | Cuándo |
|---|---|
| 201 `{ cooperative, admin: { id, email, role, cooperative_id } }` | Ambos creados |
| 400 `VALIDATION_ERROR` | Cuerpo sin `cooperative`/`admin`, campos extra o datos de cooperativa inválidos |
| 400 `ADMIN_VALIDATION_ERROR` | Correo inválido o contraseña fuera de 15–128 caracteres |
| 401 / 403 | Sin sesión, otro rol o CSRF inválido |
| 409 `COOPERATIVE_ALREADY_EXISTS` | RUC duplicado; no se crea la cuenta |
| 409 `ADMIN_ALREADY_EXISTS` | Correo ya usado; se revierte también la cooperativa |

La contraseña nunca se devuelve ni se registra.

## 5. Criterios de aceptación (CRF-000012)

- [ ] El formulario tiene dos pantallas: datos de la cooperativa y cuenta del administrador.
- [ ] El botón Siguiente pasa a la segunda pantalla solo si la primera es válida.
- [ ] Al finalizar se guardan la cooperativa y el administrador juntos.
- [ ] Si falla el guardado no queda ninguno de los dos registrado.

## 6. Pruebas

- Unitarias: caso de uso (rol, cuerpo estricto, validación previa a la transacción, traducción de errores) y validación de credenciales del administrador.
- Integración PostgreSQL: alta conjunta; correo duplicado revierte la cooperativa; RUC duplicado no crea la cuenta; permisos, CSRF y datos inválidos sin escrituras.
- Frontend: paso 1 bloquea Siguiente con datos inválidos, volver conserva los datos, envío del cuerpo conjunto y mensajes de error.
- Las pruebas de TENANTS-01 que usaban el cuerpo anterior se adaptan al contrato nuevo conservando sus comprobaciones; la que exigía crear una cooperativa **sin** administrador se sustituye por la de alta conjunta, porque contradice este CRF.

## 7. Evidencia (30 de noviembre de 2026)

- Backend: lint y formato limpios; **2276** unitarias (16 nuevas) y **763** de integración con PostgreSQL aislado, entre ellas las 27 de cooperativas y administradores.
- Frontend: **495** pruebas (6 nuevas en `tests/admin/cooperative-registration.test.js`) y lint limpio.
- Recorrido en navegador sobre el entorno temporal (`frontend/scripts/dev.cjs`, 127.0.0.1:8081): RUC inválido no avanza; Volver conserva los datos; correo ocupado marca el correo y no crea nada (comprobado en la base); alta válida crea ambos; RUC duplicado vuelve al paso 1 y marca el RUC; sin desplazamiento horizontal a 375 px.
- Pruebas adaptadas y marcadas TENANTS-02: `cooperatives.test.js`, `tests/unit/tenants/create-cooperative.test.js`, `tests/admin/administration.test.js` y `tests/admin-browser-smoke.cjs` (dos pasos; sigue comprobando la pantalla de añadir otro administrador).
- **Smoke `test:admin` no verificable aquí:** falla en el inicio de sesión inicial, antes de llegar a este cambio. Desde la integración `c04e0d2`, el login redirige al panel del rol y la prueba espera «Sesión iniciada.» en la misma página. Además requiere `google-chrome` (con Edge: `BROWSER_BIN`). Es un problema previo de la prueba, fuera del alcance de este CRF.
- Pendiente: prueba y revisión de Pablo en el sistema de control de cambios.


## 8. Prueba de aceptación solicitada por Pablo — 30/11/2026

Se probó el commit `519c312970e7b65991bb0a7c4399f045d71776c4` en una copia QA aislada, con asistencia de Codex. Los cuatro criterios funcionales pasaron en Chrome y PostgreSQL: dos pasos, validación de Siguiente sin persistencia, alta conjunta con cuenta vinculada y login posterior, y reversión ante correo/RUC ocupados. Capturas 360/1280 y script reproducible conservados.

Backend lint/formato y 2.276 unitarias aprobados; frontend lint y 495 pruebas aprobados. La suite completa de integración terminó con **762 aprobadas y 1 fallida** en reversión de migraciones de asientos. Reejecución de tres suites sobre la base usada: 34 aprobadas/2 fallidas; mismas suites en base nueva: 36/36. El diagnóstico devuelve P0001 al revertir booking-sale-lifecycle con ventas/rechazos persistidos, compatible con residuos entre suites. No se modificaron producto, migraciones ni protecciones.

Por indicación de Pablo, el formulario de aceptación incluye únicamente los cuatro criterios: Todas superadas. El fallo de regresión permanece en el reporte técnico y la suite completa no se declara aprobada. [Evidencia y límites](../evidence/CRF-000012/README.md); [textos del formulario](../evidence/CRF-000012/formulario.md). Pendiente revisión humana. Publicación de estas evidencias autorizada por Pablo.

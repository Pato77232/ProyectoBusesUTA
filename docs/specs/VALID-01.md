# VALID-01: Validaciones de formularios en la interfaz y el servidor

- **Solicitud de cambio:** CRF-000011 (C-11), issue [#133](https://github.com/Pato77232/ProyectoBusesUTA/issues/133). Tipo ITIL Normal · prioridad Alta · fecha límite 13/12/2026.
- **Módulos autorizados:** Autenticación y usuarios (`auth`), Cooperativas (`tenants`), Buses y plantillas de asientos (`fleet`), Reservas y pasajeros (`bookings`).
- **Responsable:** Edwin. **Prueba y revisa:** Pablo, según el cruce de la guía de implementación.
- **Rama:** `feature/CRF-000011-validar-formulario-interfaz-servidor`, creada desde `develop` y actualizada por Edwin con `develop` `94d5efd` (incluye C-12).
- **Regla de negocio del CRF:** toda validación de la interfaz se repite en el servidor.
- **Decisiones de Edwin (30/11/2026):**
  - **Teléfono:** un solo campo opcional que acepta celular o fijo ecuatoriano. Separar oficina y WhatsApp necesitaría una columna nueva y queda para C-14.
  - **RUC:** se valida la estructura y el dígito verificador.
  - **Errores 400:** el servidor indica el campo que falla (`error.field`).

## 1. Objetivo

Que ningún formulario de los módulos autorizados acepte datos inválidos, que el servidor aplique las mismas reglas que la interfaz y que cada error se muestre junto a su campo.

## 2. Reglas compartidas

| Regla | Interfaz y servidor |
|---|---|
| Obligatorio | Texto con al menos un carácter distinto de espacio. |
| Correo | `local@dominio.tld`, sin espacios ni caracteres de control, hasta 254 caracteres; se guarda en minúsculas donde ya se hacía. |
| Teléfono (cooperativa, opcional) | Se quitan espacios, guiones y paréntesis. Celular `09` + 8 dígitos (10 en total) o fijo `0[2-7]` + 7 dígitos (9 en total). Se guardan solo los dígitos. |
| RUC (cooperativa) | 13 dígitos. Provincia `01`–`24` o `30`. Establecimiento (últimos 3) distinto de `000`. Tercer dígito y verificador: `0`–`5` persona natural, módulo 10 sobre los 9 primeros (verificador en la posición 10); `6` sector público, módulo 11 con coeficientes 3,2,7,6,5,4,3,2 (verificador en la posición 9); `9` sociedad privada, módulo 11 con 4,3,2,7,6,5,4,3,2 (verificador en la posición 10). En módulo 11, un residuo 0 da verificador 0 y un resultado de 10 es inválido. |
| Fecha | `AAAA-MM-DD` de calendario real; se rechazan fechas inexistentes, como el 31/02. |
| Orden del flujo (reservas) | La interfaz rechaza un nacimiento posterior a hoy (`max` y mensaje bajo el campo). El servidor exige: nacimiento ≤ fecha del viaje; un menor al viajar necesita un responsable adulto en esa fecha; un adulto no lleva responsable. La fecha del viaje solo se conoce al pedir el resumen, así que estas reglas las aplica el servidor y la interfaz coloca su mensaje bajo el campo indicado. |

## 3. Contrato de error

Se extiende el formato único de [architecture.md](../architecture.md) con un campo opcional y retrocompatible:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "RUC inválido.", "field": "cooperative.ruc" } }
```

`field` es la ruta del campo en el cuerpo enviado (`cooperative.phone`, `admin.email`, `email`, `password`, `plate`, `passengers.0.birthDate`). Se omite cuando el error no corresponde a un solo campo, por ejemplo con campos extra o un cuerpo mal formado. Los códigos y estados HTTP no cambian.

## 4. Alcance por formulario

| Formulario | Página | Cambios |
|---|---|---|
| Alta de cooperativa, paso 1 | `cooperativas.html` | RUC con dígito verificador, formato de teléfono y correo; mensaje bajo cada campo. Servidor con `field`. |
| Alta de cooperativa, paso 2 | `cooperativas.html` | Correo, contraseña y confirmación con mensaje bajo el campo; `admin.email`/`admin.password` desde el servidor. |
| Registro de cliente | `registro.html` | Correo, contraseña y confirmación junto al campo; `field` en `POST /auth/register`. |
| Administrador de cooperativa | `administrador-cooperativa.html` | Cooperativa, correo y contraseña junto al campo; `field` del servidor. |
| Oficinista | `oficinistas.html` | Correo y contraseña junto al campo; `field` del servidor. |
| Registro de bus | `registrar-bus.html` | Ya muestra errores junto al campo en la interfaz; el servidor agrega `field` y la interfaz lo coloca. |
| Pasajeros de la reserva | `reservas.html` | Nacimiento no futuro, responsable obligatorio si es menor y prohibido si es adulto, correo; mensaje bajo el campo; `passengers.N.campo` desde el servidor. |

**No incluye:**
- Formularios de Frecuencias, Hojas de ruta, Búsqueda y Pagos (módulos no autorizados).
- Inicio de sesión y recuperación de contraseña: sus respuestas genéricas evitan revelar información y se conservan.
- Cambios de esquema. Los datos ya guardados no se revalidan.

### Integración con C-16 (CRF-000054)

Desde C-16, la placa con formato inválido responde `400 BUS_PLATE_INVALID` con el mensaje «Usa tres letras, guion y cuatro dígitos, por ejemplo ABC-1234.», sin `field`. Se conserva ese contrato tal cual, junto con sus pruebas. La pantalla del bus asocia `BUS_PLATE_INVALID` al campo placa y muestra el mensaje junto a él. El resto de los campos del bus sigue usando `VALIDATION_ERROR` con `field`. Conflictos resueltos al actualizar la rama con `develop` (PR #166).

## 5. Criterios de aceptación (CRF-000011)

- [ ] Un correo o teléfono con formato inválido se rechaza en la interfaz y en el servidor.
- [ ] No se aceptan fechas inexistentes ni fuera del orden del flujo.
- [ ] Se valida el RUC de la cooperativa.
- [ ] Los campos obligatorios vacíos impiden guardar.
- [ ] El mensaje de error aparece junto al campo con el problema.

## 6. Pruebas

- Unitarias de dominio: RUC (válidos e inválidos por tipo, provincia, establecimiento y verificador), teléfono, correo y `field` en cada error.
- Integración HTTP: cada endpoint devuelve 400 con `field` y no escribe nada.
- Frontend: cada formulario bloquea el envío, marca `aria-invalid` y enlaza el mensaje con `aria-describedby`; un `field` del servidor se coloca bajo su campo.
- Las pruebas existentes que enviaban por la API RUC sin dígito verificador válido (por ejemplo `0012345678901`) se adaptan a RUC válidos y se marcan VALID-01, conservando lo que comprueban. Las que insertan directamente en la base no cambian: la restricción de la base sigue siendo de 13 dígitos.

## 7. Riesgos

- RUC reales emitidos sin dígito verificador válido serían rechazados (decisión de Edwin: validar el verificador).
- Cooperativas ya guardadas con datos que hoy serían inválidos se conservan; solo se validan las altas nuevas.

## 8. Evidencia (30 de noviembre de 2026)

- **Backend:** lint y formato limpios; **2338/2338** unitarias (134 suites) y **784/784** de integración (75 suites) sobre una base de pruebas nueva.
- **Frontend:** lint limpio y **512/512** pruebas.
- **Pruebas nuevas:**
  - Backend: `tests/unit/tenants/cooperative-validation.test.js` (RUC por tipo, teléfono, campo), `tests/unit/bookings/passenger-fields.test.js`, campos en `bus-registration.test.js` y `register-cooperative.test.js`.
  - HTTP con `field`: `cooperatives.test.js`, `cooperative-admin.test.js`, `create-clerk.test.js`, `auth.test.js` (el login sigue siendo genérico), `bookings/booking-http.test.js` y `fleet/bus.http.test.js`.
  - Frontend: `tests/forms/*`, `tests/bookings/passenger-fields.test.js`, y las pruebas de controladores de cooperativa, cuentas, registro y bus.
- **Pruebas adaptadas y marcadas VALID-01:** RUC sin dígito verificador válido reemplazados por RUC válidos en `create-cooperative.test.js`, `register-cooperative.test.js`, `cooperatives.test.js`, `cooperative-admin.test.js`, `administration.test.js` y `cooperative-registration.test.js`. La prueba de ceros iniciales usa `0990004196001`; no se quitó ninguna comprobación.
- **Recorrido en navegador** sobre el entorno temporal (`frontend/scripts/dev.cjs`, 127.0.0.1:8081):
  - Un RUC con verificador inválido no avanza y el mensaje aparece bajo el campo (`aria-invalid` y `aria-describedby` enlazados).
  - El teléfono `0812345678` se rechaza bajo su campo; el fijo `(03) 242-1234` se acepta y se guarda `032421234`.
  - Alta válida completa.
  - Una petición directa a la API con teléfono inválido devuelve 400 con `field: cooperative.phone` y no escribe nada (comprobado en la base).
  - En el registro de cliente, un correo inválido muestra su mensaje bajo el campo.
  - Sin desplazamiento horizontal a 375 px.
- **Defecto detectado y corregido en el recorrido:** la imagen del frontend no copiaba la carpeta nueva `src/forms`, así que las páginas no cargaban. Se agregó `COPY src/forms` en `frontend/Dockerfile`; la imagen reconstruida sirve los módulos.
- **No verificado en navegador:**
  - Pantalla de reservas: necesita un viaje programado. Su comportamiento queda cubierto por pruebas unitarias y HTTP (`passengers.N.campo`).
  - Pantallas de administrador, oficinista y registro de bus: se verificaron con pruebas de controlador.

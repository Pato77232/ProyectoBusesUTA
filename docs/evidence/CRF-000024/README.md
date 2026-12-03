# CRF-000024 / C-24 · Verificación de la venta de boletos para la demostración

- **Solicitud:** issue [#146](https://github.com/Pato77232/ProyectoBusesUTA/issues/146). Módulos autorizados por David: Reservas y pasajeros, Pagos y comprobantes, Boletos QR e historial.
- **Responsable:** Edwin, con asistencia de Claude Code. 2 de diciembre de 2026, America/Guayaquil.
- **Rama:** `feature/CRF-000024-verificar-boletos-demostracion`, desde `develop` `08bbd46`.
- **Decisiones aplicadas:** D1 (corregir `frontend/package.json` en esta rama, commit `9e8f1f0`, aprobada por Edwin) y la verificación automatizada de los cuatro criterios.

## 1. Resultado

Los cuatro criterios de aceptación se cumplen en `develop`. No hizo falta cambiar Reservas, Pagos ni Boletos.

| Criterio | Resultado | Capturas |
|---|---|---|
| Se completa la venta de un boleto de principio a fin | Búsqueda → «Ver asientos» → reserva `PENDING_PAYMENT` → comprobante → aprobación del oficinista → reserva y asiento `SOLD` → boleto con QR en «Mis boletos» | 01, 07, 09, 10 |
| La compra exige iniciar sesión | Sin sesión, «Ver asientos» muestra «Continúa con tu cuenta» y `POST /api/v1/bookings` responde **401 `UNAUTHENTICATED`**; no se crea ninguna reserva | 02 |
| Un menor solo viaja con un adulto responsable registrado | Menor sin responsable: no hay resumen y se marca el campo del responsable. Responsable menor de 18 a la fecha del viaje: «El responsable debe ser mayor de edad en la fecha del viaje.» Responsable adulto: resumen con su nombre, reserva y boleto; total USD 2,25 con el 50 % de descuento de menor configurado (adulto USD 4,50) | 03, 04, 05, 06, 11 |
| Se valida el comprobante de pago | El oficinista no puede aprobar sin marcar «Revisé el archivo…» ni rechazar sin motivo (RN-53); en ambos casos nada cambia. Tras revisar, aprueba y el sistema vende el asiento y emite el boleto (RN-54) | 08, 09 |

Detalle de cada paso en `capturas/informe.json`. Capturas a 1280 y 375 px, sin desborde horizontal.

## 2. Cómo se verificó

Prueba nueva `frontend/tests/sale-demo-smoke.cjs`, script `npm run test:sale-demo`:

- Levanta la pila completa de `docker-compose.yml` como indica el README (build, `db`, migraciones, `backend` y `frontend`) con un proyecto Compose propio, credenciales efímeras generadas en el momento y el frontend en `127.0.0.1:18080` (`SALE_DEMO_PORT` lo cambia). Al terminar borra contenedores y volúmenes.
- Datos ficticios: una cooperativa con administrador, oficinista y cliente; un bus; frecuencias Ambato → Quito y Quito → Ambato; hoja publicada para el 01/01/2030 con tarifa USD 4,50 y descuento de menor del 50 %.
- Navegador real (Edge en modo headless) por la interfaz; la base solo se lee para comprobar estados.
- No lee `.env`, no imprime credenciales y nunca usa la base de demostración (55432).

```powershell
cd frontend
$env:BROWSER_BIN = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm run test:sale-demo
```

Nota del equipo de QA: si la terminal define `__COMPAT_LAYER` (por ejemplo `DetectorsAppHealth`), Edge 158 se relanza a sí mismo y el ayudante del navegador lo interpreta como un cierre. Ejecutar la prueba sin esa variable.

## 3. Suites del proyecto

| Suite | Resultado | Archivo |
|---|---|---|
| Frontend `npm test` y `npm run lint` | 625/625 y lint sin errores (antes de D1, `npm test` fallaba con `EJSONPARSE`) | `suite-frontend.txt` |
| Backend `npm run lint` | Sin errores | `suite-backend.txt` |
| Backend `npm run format:check` | Falla en 2 archivos previos, fuera de esta CRF | `suite-backend.txt` |
| Backend unitarias | 2.534/2.534 | `suite-backend.txt` |
| Backend integración | 817 de 877; **60 fallos en 11 suites de Flota, Frecuencias y Hojas de ruta**. Ninguna suite de Reservas, Pagos ni Boletos falla | `suite-backend.txt` |

## 4. Hallazgos en `develop`

| # | Hallazgo | Estado |
|---|---|---|
| H1 | `frontend/package.json` no era JSON válido desde el merge `7b221b3` (integración de A-05): faltaba una coma y `test:seat-types` estaba duplicado. `npm test` y `npm run` del frontend fallaban | **Corregido** en `9e8f1f0` (D1). Fuera de los módulos autorizados: declarar como desviación para David |
| H2 | 104 errores de integración «cannot truncate a table referenced in a foreign key constraint»: la tabla `cooperative_logos` (C-14 / CRF-000060, merge `f99f9db`) referencia `cooperatives` y no se agregó a las listas `TRUNCATE` de 11 suites | Sin corregir: cambia pruebas de otros módulos. Corresponde a CRF-000060 o a una CRF aparte |
| H3 | Otras 4 suites (`seat-types-develop-upgrade`, `bus.migration`, `custom-seat-layout.repository`, `daily-rotation`) fallan también solas sobre base limpia, ya en `1032baa`; `seat-types` empezó a fallar con C-13 (`08bbd46`) | Sin corregir; causa no investigada (fuera de módulos) |
| H4 | `npm run format:check` del backend falla en `create-frequency.use-case.js` y en la migración `1794440000000-create-places.js` | Sin corregir: fuera de módulos y las migraciones existentes no se editan |
| H5 | En el boleto a 1280 px, «Tipo: Normal» ocupa la columna izquierda y el QR queda abajo, con un espacio vacío grande (capturas 10 y 11). No impide la venta | Observación visual para la demostración; no se cambió |

## 5. Guion para la demostración (unos 8 minutos)

Usar cuentas y datos ficticios de la base de demostración. No ejecutar pruebas, limpiezas ni migraciones contra ella.

1. **Buscar** (cliente sin sesión): «Buscar viajes», origen, destino y fecha → aparece el viaje con su tarifa.
2. **La compra exige sesión:** pulsar «Ver asientos» → aparece «Continúa con tu cuenta». Explicar que el servidor también rechaza la reserva sin sesión (401).
3. **Iniciar sesión** como cliente y volver a «Ver asientos».
4. **Menor de edad:** elegir un asiento, escribir una pasajera de 11 años y pulsar «Ver resumen» sin responsable → se marca el responsable. Escribir un responsable de 15 años → «El responsable debe ser mayor de edad en la fecha del viaje.» Cambiarlo por un adulto → el resumen muestra el responsable y el descuento de menor.
5. **Reservar:** aceptar el resumen, «Confirmar reserva» y subir el comprobante (PDF, JPEG o PNG) dentro del plazo de 3 a 5 minutos.
6. **Validar el comprobante** (oficinista): en «Comprobantes», intentar «Aprobar pago» sin marcar la revisión y «Rechazar comprobante» sin motivo → el sistema lo impide. Marcar «Revisé el archivo…» y aprobar.
7. **Boleto:** como cliente, «Mis boletos» → boleto con QR, pasajero, asiento y valor.

## 6. Archivos

- `capturas/`: 22 capturas numeradas por paso y `informe.json`.
- `suite-backend.txt` y `suite-frontend.txt`: comandos y resultados.

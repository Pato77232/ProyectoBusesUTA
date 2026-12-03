# Evidencia de CRF-000069 — Validar el QR del boleto al abordar

Fecha: 3 de diciembre de 2026. Rama `feature/CRF-000069-validar-qr-abordaje`, base `develop` `1d2f3d9`.
Datos de prueba ficticios.

## Resultados

| Prueba | Resultado |
|---|---|
| Unitarias backend | 2.596/2.596 |
| Integración de boletos (`tests/integration/tickets`, PostgreSQL aislado) | 20/20, incluida `boarding.http.test.js` (7) |
| C2: cuatro validaciones simultáneas del mismo boleto | 1 aprobada (200) y 3 rechazadas (409); una sola marca en la base |
| Frontend + lint | 649/649, lint OK |
| Chrome real con API, PostgreSQL y la configuración real de Google Wallet | 13/13 (`resultados.json`) |

## Lo que se verificó en Chrome

- El pase de Google Wallet generado por el sistema lleva el mismo QR del boleto, y **ese QR se
  valida** en la pantalla de abordaje: «Abordaje confirmado» con pasajero y viaje, sin cédula.
- Repetir el mismo boleto: «Boleto ya usado» con la hora del primer uso.
- El QR impreso de otro boleto se valida igual.
- Boleto inexistente, texto que no es boleto y boleto de otra cooperativa: rechazados sin datos.
- Un cliente no ve el formulario; 360 px sin desbordamiento.
- En navegadores sin `BarcodeDetector` (Chrome de escritorio en Windows) se ofrece escribir el
  código; en Chrome para Android aparece «Escanear QR con la cámara».

## Escaneo con la cámara de un teléfono real

Teléfono Android con Chrome en la misma red Wi-Fi que la PC (`http://192.168.100.184:8088`,
API y PostgreSQL aislados con datos ficticios). La cámara exige un contexto seguro; para la
prueba en red local se marcó ese origen en `chrome://flags` → «Insecure origins treated as
secure». En producción el sitio se sirve por HTTPS y no hace falta.

1. El oficinista inicia sesión en el teléfono, pulsa «Escanear QR con la cámara», acepta el
   permiso y apunta al QR del boleto mostrado en «Mis boletos» del cliente en la PC.
2. Resultado: «Abordaje confirmado» con pasajero (1 de 2), viaje Ambato → Latacunga, salida y
   código del boleto, sin cédula.
3. Al escanear de nuevo el mismo boleto: «Boleto ya usado» con la fecha y hora del primer uso.
4. En la base quedó una sola marca por boleto, registrada por el oficinista (`CLERK`).

## Capturas

| Archivo | Qué muestra |
|---|---|
| `abordaje-formulario-1280.png` | Pantalla del oficinista |
| `abordaje-confirmado-1280.png` | Abordaje confirmado con el QR del pase de Google Wallet |
| `abordaje-ya-usado-1280.png` | Segundo intento rechazado con la hora del primer uso |
| `abordaje-360.png` | Vista móvil |
| `camara-telefono-escaneando.png` | Cámara del teléfono leyendo el QR del boleto en la pantalla de la PC |
| `camara-telefono-confirmado.png` | Abordaje confirmado tras el escaneo con la cámara |
| `camara-telefono-ya-usado.png` | Segundo escaneo del mismo boleto rechazado |

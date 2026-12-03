# Evidencia de CRF-000033 — Agregar el boleto a Google Wallet

Fecha: 2 de diciembre de 2026. Rama `feature/CRF-000033-google-wallet`, base `develop` `1d2f3d9`.
Datos de prueba ficticios (pasajeras «QA», cédula de ejemplo de los fixtures del proyecto).

## Resultados

| Prueba | Resultado |
|---|---|
| Unitarias backend (`npx jest tests/unit`) | 2.579/2.579 |
| Integración de boletos y Wallet (`tests/integration/tickets`, PostgreSQL aislado) | 13/13 |
| Integración completa (`tests/integration`) | 865/888; las mismas 23 fallas en `develop` `1d2f3d9` sin cambios (hojas de ruta y flota), ninguna de este CRF |
| Frontend (`node --test`, lint) | 644/644, lint OK |
| Chrome real con API, PostgreSQL y la configuración real de Google | 11/11 |
| Validador de la Pay & Wallet Console con el pase generado por el código | «Se ha verificado correctamente» |
| Enlace firmado abierto en Google con la cuenta del emisor | Google muestra el pase y lo guarda |
| Android (modo demo) | Pase visible con el mismo código del boleto |

## Capturas

| Archivo | Qué muestra |
|---|---|
| `mis-boletos-con-wallet-1280.png` | «Mis boletos» con «Agregar a Google Wallet» en cada boleto |
| `mis-boletos-con-wallet-360.png` | La misma pantalla en móvil (360 px) |
| `mis-boletos-sin-wallet-1280.png` | Sin configuración el botón no aparece |
| `google-wallet-pase-aceptado.jpg` | Google acepta el enlace firmado («Añadir tarjeta de transporte») |
| `google-wallet-boleto1-anadido.jpg` | Pase añadido desde el botón real de «Mis boletos» |
| `google-wallet-pase-guardado-con-qr.jpg` | Pase guardado con logo, ruta, horarios y QR |
| `android-notificacion.png` | Notificación de Android: pase agregado a la Billetera |
| `android-pase-guardado.png` | Pase en Android con pasajera, QR y código del boleto |

## Cómo reproducir

1. Preparar la cuenta según `docs/procedimientos/google-wallet-cuenta-emisor.md`.
2. Definir las cinco variables `GOOGLE_WALLET_*` en el `.env` local y montar la clave con un
   archivo de Compose fuera del repositorio.
3. Comprar un boleto con una cuenta de cliente, abrir «Mis boletos» y pulsar «Agregar a Google
   Wallet». En modo demo solo pueden guardar el pase las cuentas con acceso a la consola.
4. Comprobar que el código bajo el QR del pase coincide con el del boleto. El contenido del QR es
   `TRANSVIAJE:TICKET:<código>`, idéntico al QR impreso.

El escaneo del QR al abordar corresponde al rol Chofer/Controlador, fuera de esta fase.

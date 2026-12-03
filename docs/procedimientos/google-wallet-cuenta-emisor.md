# Preparar la cuenta de emisor de Google Wallet (CRF-000033)

Decisión C1 del equipo: usar una **cuenta del equipo**. Si Google exige datos de una empresa que
el equipo no tiene, se usa como respaldo la cuenta de Google de **una persona**, invitando a los
demás como usuarios. Esta guía sirve para los dos casos.

> Nunca subir a Git ni pegar en chats la clave JSON de la cuenta de servicio. Se guarda fuera del
> repositorio y se monta en el contenedor como archivo de solo lectura.

## ¿Hace falta una empresa registrada?

- Para **probar** (modo demo) **no**: la Google Pay & Wallet Console permite crear el perfil de
  negocio con una cuenta de Google normal, indicando el nombre comercial (transViaje) y un país.
  Los pases salen marcados «[TEST ONLY]» y solo los pueden guardar los usuarios de prueba
  registrados. Es suficiente para la revisión académica.
- Para **publicar** a cualquier usuario sí se pide el *publishing access*, que Google revisa con
  datos del negocio. No se solicita en este proyecto.

## Opción A · Cuenta del equipo (recomendada)

1. Crear una cuenta de Google nueva para el equipo (por ejemplo, un Gmail del proyecto) con
   verificación en dos pasos. La contraseña la guarda el equipo, no se comparte por chat abierto.
2. Con esa cuenta, abrir la Google Pay & Wallet Console y crear el **perfil de negocio**
   (nombre comercial transViaje, país Ecuador). Dejar vacíos los datos legales opcionales.
3. Entrar en **Google Wallet API** y aceptar las condiciones. Anotar el **Issuer ID** numérico que
   muestra esa sección (no confundir con el identificador alfanumérico del perfil de Google Pay).
4. **Users → Invite a user**: invitar a los integrantes que administran el pase.

## Opción B · Respaldo con la cuenta de una persona

Igual que la opción A, pero con la cuenta de Google personal del integrante que se haga cargo.
Ese integrante invita a los demás en **Users** para que nadie dependa de una sola sesión, y se
anota en el expediente quién es el titular.

## Pasos comunes

1. **Google Cloud:** con la misma cuenta, crear un proyecto (por ejemplo `transviaje-wallet`) y
   habilitar la **Google Wallet API**.
2. **Cuenta de servicio:** IAM → Cuentas de servicio → crear; luego *Keys → Add key → JSON*.
   Guardar el archivo fuera del repositorio.
3. **Autorizarla:** en la Pay & Wallet Console, *Users → Invite a user* con el correo de la
   cuenta de servicio y el rol **Developer**.
4. **Activar la Wallet API en la consola:** *API de Google Wallet → Build your first pass* y
   aceptar sus términos (lo hace la persona titular). Ahí aparece el **ID de la entidad emisora**
   (Issuer ID), distinto del *Merchant ID* del perfil.
5. **Clase del pase:** la consola no tiene un botón para crear clases Transit. Se crea **desde la
   misma consola**, sin código del proyecto: *API de Google Wallet → Validar → Validar la cadena
   JSON de la API*, pegando un JWT sin firmar con `iss` = correo de la cuenta de servicio,
   `payload.transitClasses` (id `<issuerId>.transviaje_bus`, `issuerName`, `reviewStatus:
   UNDER_REVIEW`, `transitType: BUS`, `logo` con URL HTTPS pública) y un `transitObjects` de
   demostración que la use. Pulsar **Validar** y luego **Hacer llamada a la API**; la consola
   responde «Guardado».
6. **Usuarios de prueba:** en modo demo solo pueden guardar pases las cuentas de Google con
   acceso a la consola (*Usuarios*); invitar ahí a quienes probarán en Android.

> Requisito de Google comprobado: si el pase lleva `passengerNames`, también debe llevar
> `passengerType` (el código envía `SINGLE_PASSENGER`).

### Configuración creada el 2 de diciembre de 2026 (CRF-000033)

| Dato | Valor |
|---|---|
| Cuenta titular | cuenta de Google del equipo (opción A de C1) |
| Proyecto de Google Cloud | `transviaje-wallet` |
| Issuer ID | `3388000000023257382` |
| Clase | `3388000000023257382.transviaje_bus` (Transit · Bus, «transViaje») |
| Cuenta de servicio | `transviaje-wallet-signer@transviaje-wallet.iam.gserviceaccount.com`, rol Desarrollador |
| Clave | archivo JSON fuera del repositorio, en la máquina de la responsable |

Ninguno de estos datos es secreto salvo la clave, que nunca se versiona.

## Activarlo en local

En el `.env` local (no versionado):

```
GOOGLE_WALLET_ISSUER_ID=3388000000023257382
GOOGLE_WALLET_CLASS_SUFFIX=transviaje_bus
GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL=transviaje-wallet-signer@transviaje-wallet.iam.gserviceaccount.com
GOOGLE_WALLET_PRIVATE_KEY_FILE=/run/secrets/google-wallet.json
GOOGLE_WALLET_ORIGINS=<origen desde el que se abre la app, p. ej. http://localhost:8088>
```

y un `docker-compose.override.yml` local (no versionado) que monte el JSON:

```yaml
services:
  backend:
    volumes:
      - C:/ruta/fuera/del/repo/google-wallet.json:/run/secrets/google-wallet.json:ro
```

Si algo falta o la clave no corresponde al correo, el backend arranca igual, registra un aviso
sin datos sensibles y el botón no aparece.

## Prueba en Android (T4)

Con un usuario de prueba: comprar un boleto, abrir «Mis boletos», pulsar «Agregar a Google
Wallet», guardar el pase y comprobar que el QR del pase es el mismo del boleto y que la validación
de abordaje lo acepta. Guardar capturas como evidencia.

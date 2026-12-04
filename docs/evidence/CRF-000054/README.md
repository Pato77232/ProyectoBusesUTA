# C-16 / CRF-000054 — evidencia de implementación

30 de noviembre de 2026, America/Guayaquil. Rama `feature/CRF-000054-validacion-placa-bus`, base develop `ea34418`. [Spec](../../specs/CRF-000054.md), [issue #138](https://github.com/Pato77232/ProyectoBusesUTA/issues/138). Spec, implementación y verificaciones asistidas por Codex a solicitud de Pablo.

## Resultado y decisión sobre tres dígitos

Las altas nuevas exigen tres letras ASCII, guion y cuatro dígitos. Se conservan minúsculas/mayúsculas y espacios exteriores mediante la normalización existente. No se añaden ceros: `ABC-123` se rechaza; `ABC-0123` conserva el cero ingresado. Esta decisión conservadora se documenta dentro del alcance delegado y no acredita revisión del CCC de la condición del ticket.

El almacenamiento sigue siendo canónico (`ABC1234`) y la presentación conserva `ABC-1234`. No se modifica el normalizador interno, el repositorio, el esquema ni las migraciones. El caso de uso de alta valida la placa original antes de consultar catálogo/persistir; reutiliza el resto de validaciones y roles/CSRF. El error específico `BUS_PLATE_INVALID` se traduce a 400 por el mecanismo de validación existente, con mensaje claro; se incluye metadato interno `field: plate` para conservar compatibilidad con mensajes por campo, sin alterar el cuerpo HTTP actual.

Frontend usa una regla pura y mensaje compartidos por el formulario y el controlador. Se añade ayuda visible, error junto al campo y `aria-invalid`. No se trunca la entrada ni se transforma una placa de tres dígitos en otra distinta. Se conservan los campos/foto para corregir. Sin dependencias nuevas ni cambios en configuración del servidor.

## Pruebas ejecutadas

| Verificación | Resultado final |
|---|---|
| Frontend lint | Aprobado |
| Frontend suite completa | 546 pruebas aprobadas |
| Backend lint y formato | Aprobados |
| Backend suite unitaria | 2.338 pruebas / 136 suites aprobadas |
| Backend integración | 794 pruebas / 79 suites aprobadas |
| Chrome con API/PostgreSQL reales | Aprobado; browser-report.json |

Lint/suites con Node 24.21.0 en Docker. Integración contra PostgreSQL 16.13 exclusivo, tmpfs, red propia, base `busesuta_test`, NODE_ENV=test. Se reutilizan las dependencias exactas del lock de este checkout; no se actualizan ni añaden paquetes. No se leen `.env` ni se conecta a bases interactivas. Logs `.log` locales ignorados según `.gitignore`; resultados consolidados versionables en [verification.json](verification.json).

Comandos desde sus carpetas: `npm run lint`, `npm run format:check` (backend), `npm test`. El HTML de registro conserva el formato previo fuera del campo de placa para evitar mezclar reformateos ajenos. Las fuentes/pruebas modificadas se comprueban con Prettier según la configuración existente de backend; no se afirma un formato global de todas las pantallas históricas.

## Cobertura significativa

- Formato estricto público: válido, minúsculas y espacios, ceros conservados, guion ausente, tres dígitos, guion tipográfico/repetido, caracteres no ASCII, longitudes inválidas y tipos no textuales.
- Se valida ASCII antes de convertir mayúsculas: entradas como `ßA-1234` no pasan al expandirse a `SSA-1234`.
- Placa inválida rechazada antes de consultar catálogo o persistir. El normalizador canónico permanece idempotente y sigue presentando registros existentes.
- HTTP real: 400 con mensaje específico, sin buses/asientos/fotos ni archivos parciales; 201 y lectura posterior con guion; 409 por duplicado con minúsculas/espacios y desde otra cooperativa, conservando bus, asientos y archivos anteriores.
- Datos completos y referencias: se conserva la regresión existente de campos obligatorios, números de unidad, grupos ajenos, plantillas, tipos, fotos, roles y CSRF.
- Se actualiza el caso frontend que antes aceptaba guion opcional: ahora verifica mayúsculas con guion y se añade el rechazo explícito sin guion. No se elimina cobertura; el cambio responde al nuevo criterio C-16. Las pruebas de normalización interna existentes se conservan sin cambios.

## Recorrido reproducible

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node frontend/tests/bus-plate-smoke.cjs
```

El script prepara y retira un stack QA propio con nginx/Express/PostgreSQL, sin mocks de API. Utiliza cuenta, grupo, chasis y foto PNG ficticios. Prepara un registro canónico existente `OLD0123` mediante el repositorio interno y verifica que sigue presentándose como `OLD-0123`; esto modela datos existentes y no habilita el alta pública sin guion.

Se comprueban rechazo HTTP directo de entradas inválidas, error local sin POST, conservación de campos/foto, envío por Enter, corrección y alta real `ABC-1234`, dato obligatorio vacío y duplicado normalizado. Se compara la base antes/después de rechazos y se confirma que no cambia el registro previo. La matriz HTTP backend comprueba además archivos y duplicado entre cooperativas.

Capturas: `placa-error-1280.png`, `placa-error-360.png`, `placa-error-zoom-200.png` y `alta-correcta.png`. Revisadas visualmente: ayuda y error legibles, foco visible y datos conservados. Navegador controlado con Node 26.4.0 del host; servidor Node 24.21.0.

## Ejecuciones y límites

La primera suite aprobó 543 pruebas frontend, 2.335 unitarias y 793 integraciones backend, con Chrome aprobado. La revisión posterior identificó el caso de expansión Unicode al convertir mayúsculas: se corrigió, se añadieron regresiones y las suites y Chrome aprobaron nuevamente sobre el código final. Esas cifras iniciales no se suman ni sustituyen el resultado final.

No se consultan fuentes externas de placas ni se certifica validez registral: se verifica el formato solicitado por el ticket. Sin lector de pantalla, otros navegadores ni zoom nativo; el 200 % se comprueba mediante zoom CSS. No se ejecutan operaciones de migración o corrección de datos existentes.

## Entrega

Pablo autorizó cinco commits y push a la rama remota homónima. La confirmación de publicación se comprueba contra el SHA remoto al entregar. Sin PR ni despliegue de CRF54. Revisión humana, validación de la condición del CCC e integración pendientes. La PR #166 sigue separada: sus validaciones por campo deben conservarse al integrar; no se incorporó su código en este trabajo.

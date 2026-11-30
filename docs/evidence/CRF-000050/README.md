# C-07 / CRF-000050 — evidencia local

29 de noviembre de 2026. Base `a320882`, rama `feature/CRF-000050-gestionar-tipos-personalizados-de-asientos`. Implementación y verificación asistidas por Codex; consolidadas después en siete commits locales autorizados. Sin push, PR, revisión humana o integración.

| Verificación final | Resultado |
|---|---|
| Backend `npm run lint` | Aprobado |
| Backend `npm run format:check` | Aprobado |
| Backend `npm test`: unitarias | 2.205/2.205; 127 suites |
| Backend `npm test`: integración | 745/745; 72 suites |
| Frontend `npm run lint` | Aprobado, incluidos Boletos |
| Frontend `npm test` | 405/405, incluidos Boletos y selección múltiple |
| Construcción de imágenes finales | Backend y frontend aprobados |
| Chrome real contra stack QA exclusivo | Catálogo, editor y alta de bus con foto aprobados |
| Aplicación local actualizada | Health 200, página de tipos 200 y API sin sesión 401 en puerto 8082 |

Backend ejecutado bajo Node 24.21.0 en Docker contra PostgreSQL 16.13 en tmpfs, base `busesuta_test` y red exclusiva. No se leyó `.env` ni se cambiaron dependencias del lock. La suite completa final tardó 197,52 s en integración; no se ampliaron timeouts. Se corrigieron fallos iniciales de preparación/expectativas de pruebas al añadir las tablas y migración; las reglas de aislamiento, integridad y protección histórica permanecen verificadas. Véase spec sección 11 para las adaptaciones de fixtures.

## Pruebas nuevas significativas

Validación de nombre/color y tratamiento inmutable; roles y tenant; duplicados incluso inactivos; alta transaccional de cooperativas con fallo del inicializador; asignación completa por posición; ACCESSIBLE no ofrecido; tipo ajeno/inactivo rechazado; desactivación concurrente mientras el alta espera bloqueo; FK cruzada rechazada por SQL; congelación de nombre/color; reversión/reaplicación sin modificar asientos protegidos; down rechazado con personalizados o nombre congelado distinto aunque el catálogo haya vuelto al inicial. Propagación a inventario, disponibilidad y boleto; precios exactos Normal/VIP y descuentos sin nuevas fórmulas; presentación legada sin inventar UUID históricos; extensión incompleta rechazada.

## Navegador y capturas

Recorrido reproducible desde la raíz (configurar `BROWSER_BIN` para Chrome local):

```sh
npm --prefix frontend run test:seat-types
```

El script crea y retira su propio stack y perfil QA, usa usuarios y fotos ficticios y no modifica la instancia interactiva. Verifica sesión/CSRF reales, categorías iniciales, creación personalizada, color por posición, alta real con fotografía y descriptor conservado después de editar/desactivar. Comprueba reflujo sin desbordamiento a 360/1280 px, foco de teclado y carga del módulo de reservas. Los recursos locales `data:` tienen origen opaco; la comprobación rechaza conexiones HTTP externas.

- [Catálogo móvil](catalogo-360.png)
- [Catálogo escritorio](catalogo-1280.png)
- [Editor móvil](editor-360.png)
- [Editor escritorio](editor-1280.png)
- [Reporte de navegador](browser-report.json)
- [Verificación consolidada](verification.json)

Capturas revisadas visualmente por Codex. No certifican lector de pantalla, zoom nativo 200%, otros navegadores ni aceptación humana. El recorrido visual cubre catálogo/editor y alta; venta/historia se verifican mediante contratos y PostgreSQL, sin afirmar una compra/pago visual de extremo a extremo.

## Instancia interactiva conservada

Actualización local en `http://127.0.0.1:8082/pages/tipos-asiento.html`. Se copiaron fuentes/scripts/migraciones al backend de desarrollo existente, se aplicó el migrador real y se reinició solo ese backend. Se reconstruyó y recreó únicamente el frontend con `--no-deps`. No se retiró ni reinició PostgreSQL. La comprobación previa/posterior confirmó que todos los IDs existentes de cooperativas, usuarios y buses permanecieron; no se inspeccionaron ni cambiaron credenciales. Las imágenes finales también se construyeron desde el repositorio. No se crearon cuentas de demostración en la instancia interactiva.

La página requiere sesión de administrador de cooperativa. El entorno externo de pruebas, revisión humana y despliegue externo siguen pendientes; no se marca el ticket cerrado.


## Ajuste posterior: acciones sobre varios asientos

Solicitud de Pablo del 29 de noviembre: seleccionar grupos de posiciones y aplicar tipo o No vender seleccionados mediante botones. La plantilla ahora se representa con su geometría fija, pisos, pasillos y servicios. La selección se distingue por `aria-pressed` y borde; nombre/color, selección y oferta son estados independientes.

Comprobaciones del ajuste: lint aprobado y 405/405 pruebas frontend, con diez casos del modelo de selección. El recorrido Chrome actualizado prueba seleccionar dos pisos, alternar selección con teclado, limpiar al cambiar plantilla, aplicar tipo a dos posiciones, excluir/restaurar una sin perder tipo, marcar/quitar accesibilidad y actualizar catálogo conservando estado. El alta real con foto devuelve ambos tipos VIP, uno no ofrecido y capacidad 41. Capturas móvil/escritorio actualizadas y revisadas visualmente.

El backend no cambió en este ajuste; sus cifras de 2.205 unitarias y 745 integraciones corresponden a la verificación previa completa. Solo se reconstruyó y recreó el frontend interactivo con `--no-deps`, manteniendo backend, base de datos y cuenta de prueba. No se añadió migración para el ajuste de UI. Los commits locales posteriores constan en la spec; sin PR.

Para usarlo: abrir Registrar bus, elegir plantilla, seleccionar las posiciones deseadas y pulsar Aplicar tipo o No vender seleccionados. Limpiar selección conserva las configuraciones aplicadas; Volver a ofrecer revierte la exclusión. La configuración se guarda con Registrar bus.


## Commits locales

La implementación y evidencia se consolidaron por autorización de Pablo en siete commits. Ver [spec sección 13](../../specs/CRF-000050.md) para los seis hashes funcionales/de pruebas y el commit documental que contiene este reporte. Tras la consolidación del código se repitieron lint y 405 pruebas frontend, aprobados. No se alteró el código backend previamente verificado ni se hizo push o PR.

La creación posterior de una cuenta de prueba local fue solicitada por el usuario; su contraseña no se versiona.


## Integración posterior de develop

Los resultados anteriores corresponden a la consolidación inicial. La integración con `develop` y su nueva verificación se registran en [el reporte del 29 de noviembre](merge-develop-2026-11-29.md), incluida la renumeración de la migración y la precaución para bases que ya aplicaron la numeración anterior. Los siete commits iniciales y el commit de integración `2497752` fueron publicados en la rama de CRF-000050.


## Registro documental — 30/11/2026

Se actualizó la trazabilidad del trabajo realizado en CRF-000050: catálogo de tipos por cooperativa, asignación por selección múltiple y control de asientos ofrecidos, con evidencias enlazadas en este reporte. Esta actualización es únicamente documental; no modifica funcionalidades ni representa una nueva ejecución de pruebas. Se mantienen los resultados y límites registrados en la evidencia de integración.


## Guía de consulta de evidencias

Para revisar CRF-000050, consultar en este orden:

1. [Spec funcional](../../specs/CRF-000050.md): alcance y comportamiento acordados del catálogo y la selección múltiple.
2. [Reporte del navegador](browser-report.json): escenarios ejecutados sobre catálogo, editor y alta de bus.
3. [Integración con develop](merge-develop-2026-11-29.md): resultados posteriores a la integración y límites de actualización de bases existentes.

Las cifras de cada reporte corresponden a su ejecución original; no deben sumarse como pruebas distintas ni interpretarse como una nueva ejecución por esta guía.

# C-09 / CRF-000052 — evidencia de implementación

30 de noviembre de 2026, America/Guayaquil. Rama `feature/CRF-000052-editor-panel-administrador`, base develop `cd13450`. [Spec](../../specs/CRF-000052.md), [issue #131](https://github.com/Pato77232/ProyectoBusesUTA/issues/131). Spec, implementación y comprobaciones asistidas por Codex por solicitud de Pablo; sin atribuir aprobación humana ni del comité.

## Funcionalidad heredada y cambio C-09

C-08 ya integró editor, enlace del administrador, persistencia privada, versionado y autorización COOPERATIVE_ADMIN. La venta del oficinista ya incluye mapa, disponibilidad y selección. C-09 conserva esos componentes y cierra la retirada de acceso en la interfaz: se verifica identidad completa, se comprueba el mismo usuario/tenant antes de guardar/refrescar y se limpian formulario, referencias, lista y geometría cuando hay 401/403 o cambio de identidad. Los controles permanecen ocultos/deshabilitados; el bloque finally no los reactiva después de un rechazo.

El guard se prueba por separado con cliente/callback inyectados. Los botones de listado/cuadrícula y los eventos de guardado respetan su autorización. Guardar y refrescar quedan serializados para evitar respuestas concurrentes sobre el borrador. El error recuperable de conexión conserva el diseño y permite reintentar. El oficinista rechazado recibe una acción para volver a boletería.

La decisión sobre controles del oficinista se documenta en la spec: conserva únicamente el flujo de venta ya existente (viaje/tramo, mapa, selección/refresco, pasajeros/beneficios, reserva, efectivo e impresión); no crea/copia/renombra/guarda ni edita la geometría de plantillas. No se alteran las reglas de caja ni los permisos de servidor.

No hay cambios de backend de producción, esquema, migraciones, dependencias o lock. Se añade una prueba HTTP con sesiones/CSRF reales: CLERK, CUSTOMER y SYSTEM_ADMIN no leen catálogo/diseño ni crean/actualizan; sin sesión se rechazan las operaciones y se comprueba que los intentos no cambian diseños/versiones.

## Comprobaciones

| Comprobación                    | Resultado                                            |
| ------------------------------- | ---------------------------------------------------- |
| Frontend `npm run lint`         | Aprobado                                             |
| Frontend `npm test`             | 530 pruebas aprobadas, incluidas 14 nuevas del guard |
| Backend `npm run lint`          | Aprobado                                             |
| Backend `npm run format:check`  | Aprobado                                             |
| Backend `npm test`, unitarias   | 2.314 pruebas / 135 suites aprobadas                 |
| Backend `npm test`, integración | 788 pruebas / 79 suites aprobadas                    |
| Chrome específico               | Aprobado; resultado final en `browser-report.json`             |

Lint/suites en Docker Node 24.21.0. PostgreSQL 16.13 exclusivo con tmpfs, red exclusiva y base `busesuta_test`, `NODE_ENV=test`. Se reutilizan las dependencias exactas del lock ya restauradas en este checkout; sin actualización de paquetes ni lectura de `.env`. Los logs `.log` quedan locales según `.gitignore`; la verificación consolidada conserva comandos, resultados y límites.

## Recorrido real reproducible

Desde la raíz, con Docker y Chrome disponibles:

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node frontend/tests/seat-layout-roles-smoke.cjs
```

El script crea/retira un stack QA propio mediante el lanzador existente. Crea identidades ficticias de dos cooperativas, un bus, frecuencias y una hoja programada/tarifada/publicada por la API real. Los asientos del mapa pertenecen a ese viaje real; no se sustituye el mapa ni su disponibilidad por dobles.

Escenarios: entrada por teclado desde panel; creación/edición v1/v2; borrador recuperable; cambio real a otro administrador/tenant y logout real mientras se edita; 403 de escritura; administrador ajeno 404; CLERK bloqueado por URL y GET/POST/PUT; retorno a boletería, mapa y selección/quitar selección por teclado, refresco; snapshots y asientos físicos del bus conservados. Capturas a 360/1280 px y zoom CSS 200 %.

Solo el fallo de conexión en `auth/me` y el rechazo 403 después de verificar sesión se simulan expresamente para probar la recuperación/revocación de UI. Los demás escenarios usan nginx, Express, sesiones/CSRF y PostgreSQL reales. El controlador Chrome usa Node 26.4.0 del host; el servidor usa Node 24.21.0.

## Intentos y límites

La preparación inicial intentó crear dos administradores para una cooperativa: la restricción legítima de unicidad lo rechazó. Se corrigió el fixture usando un administrador por cooperativa; no se alteró la restricción. Otro intento se detuvo por redeclarar una variable global en la evaluación CDP: se encapsularon los pasos. La selección de asientos necesitó esperar a que terminara la carga y usar el evento Enter completo de Chrome macOS (incluido retorno de carro); no se reemplaza por un click simulado para certificar teclado. No se presentan esos intentos como aprobados.

El recorrido C-09 verifica mapa/selección, no completa un cobro visual. Las pruebas backend existentes de venta en efectivo forman parte de la regresión aprobada. La tabla y el mapa de boletería conservan desplazamiento horizontal interno en móvil; se comprobó el acceso por teclado al asiento de la última columna. No se certifican lector de pantalla, otros navegadores, zoom nativo ni pruebas con usuarios. Las fotografías son referencias ficticias no utilizadas por este escenario.

## Entrega

Pablo autorizó posteriormente crear los cinco commits acordados y publicarlos en la rama existente de C-09. La entrega se consolida en spec/plan, protección del editor con unitarias, matriz HTTP, recorrido Chrome y evidencia/registro. El SHA remoto se compara con el local después del push. Sin PR, integración o despliegue de C-09. La revisión humana y el estado oficial del sistema de cambios siguen pendientes. La recomendación de commits separa spec, protección de interfaz con sus unitarias, matriz HTTP, navegador y evidencia/registro.

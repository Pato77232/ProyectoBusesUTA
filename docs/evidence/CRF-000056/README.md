# C-26 / CRF-000056 — evidencia de implementación

30 de noviembre de 2026, America/Guayaquil. Rama `feature/CRF-000056-listado-y-filtros-de-flota`, base `94d5efd9090f82078bf5ff442d29cc84f20aa83e`. Implementación asistida por Codex a solicitud de Pablo. [Spec](../../specs/CRF-000056.md) y [ticket #148](https://github.com/Pato77232/ProyectoBusesUTA/issues/148).

## Resultado funcional

El panel de operaciones ofrece «Consultar flota» en Flota. El inventario permite elegir un grupo por UUID o «Todos», muestra el conteo y conserva activos/inactivos y orden. Las opciones provienen de los grupos representados en el inventario autorizado; no se inventa «Interprovincial» ni se requiere otro catálogo. Filtrar no realiza nuevas peticiones. Un cambio de estado refresca el inventario y conserva la selección; si el grupo queda vacío, el aviso de éxito conserva además la explicación y cómo volver a «Todos». El detalle oculta el selector. Un error de acceso limpia las tarjetas y oculta el filtro.

No se modificaron backend, esquema, dependencias, lock, reglas comerciales ni las ramas C-07/C-08. La rama se preparó en un worktree propio porque el checkout anterior contenía trabajo ajeno a C-26.

## Comprobaciones ejecutadas

| Comprobación                           | Resultado                                       |
| -------------------------------------- | ----------------------------------------------- |
| Frontend `npm run lint`                | Aprobado                                        |
| Frontend `npm test`                    | 505 pruebas aprobadas; 10 nuevas para el filtro |
| Backend `npm run lint`                 | Aprobado                                        |
| Backend `npm run format:check`         | Aprobado                                        |
| Backend `npm test`, unitarias          | 2.276 pruebas / 132 suites aprobadas            |
| Backend `npm test`, integración        | 763 pruebas / 75 suites aprobadas               |
| Formato de archivos nuevos/modificados | Aprobado     |
| Chrome real                            | Aprobado; escenarios en `browser-report.json` |
| `git diff --check`                     | Aprobado     |

Lint y suites ejecutados con Node 24.21.0 en Docker. Se restauraron exactamente las dependencias del lock con `npm ci --ignore-scripts` en este worktree; sin actualización del lock ni instalación de nuevas dependencias. PostgreSQL 16.13 se ejecutó en un contenedor exclusivo, red exclusiva y almacenamiento temporal en memoria, base `busesuta_test`, `NODE_ENV=test`. No se leyeron archivos `.env` ni se conectaron estas pruebas a datos interactivos.

Los logs `.log` permanecen locales conforme al `.gitignore`; [verification.json](verification.json) conserva comandos, resultados y límites para revisión. No se suman las cifras de ejecuciones repetidas.

## Regresión y navegador

Las aserciones anteriores de inventario y estado se conservaron; solo se extendieron los dos dobles de vista con el nuevo método `filters`. Las pruebas nuevas cubren UUID de grupo, homónimos, activos/inactivos, «Todos» sin consultas extra, inventario vacío, respuesta inválida, refresco, grupo seleccionado sin unidades y caché invalidada ante 401/403.

El recorrido `frontend/tests/fleet/bus-inventory-filter-browser.cjs` prepara y retira su propio stack mediante el lanzador existente. Usa identidades y datos ficticios; Chrome opera con sesión/CSRF reales contra Express/PostgreSQL y nginx. El servidor usa Node 24; el controlador de Chrome se ejecutó en el host con Node 26.4.0. La selección por teclado se realiza con la letra inicial del grupo, además de Tab y Enter para navegación. Los primeros intentos se detuvieron por la inyección de flechas en el selector nativo de macOS; se reprodujo esa limitación en un selector mínimo y se usó el recorrido nativo por letra, manteniendo la aserción de selección y resultados.

Se corrigió también la preparación del escenario de desaparición: la intercepción de lectura se instala antes de crear el cliente HTTP, pues reemplazar fetch después no afecta al cliente ya construido. El recorrido final pasó con la intercepción efectiva y todas las aserciones conservadas.

El cambio de estado, el listado inicial, el detalle textual, las restricciones de rol/tenant y el inventario vacío se comprueban contra API real. El escenario donde desaparecen las unidades del grupo y el fallo 503 sustituyen expresamente solo la lectura de inventario: permiten comprobar recuperación sin borrar datos reales. La simulación no acredita eliminación concurrente de buses en producción.

Capturas: `filtro-1280.png`, `filtro-360.png`, `filtro-zoom-200.png` y `flota-vacia.png`. Se comprueba reflujo con ancho de documento, foco y acciones; no se certifican lector de pantalla, otros navegadores ni pruebas con usuarios. Las fotografías ficticias no forman parte de la verificación visual; el alcance es listado, filtro y detalle textual.

Para reproducir en macOS con Docker disponible, desde la raíz:

```sh
BROWSER_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node frontend/tests/fleet/bus-inventory-filter-browser.cjs
```

## Revisión y entrega

La revisión de código asistida detectó que el aviso de estado sobrescribía el vacío del grupo. Se corrigió conservando ambos textos y se añadió la aserción DOM al smoke. La segunda revisión no identificó otros defectos concretos. La revisión de IA no sustituye aprobación humana.

Pablo autorizó posteriormente crear los cinco commits acordados y hacer push a la rama de C-26. Se consolida la entrega en spec, funcionalidad con pruebas, acceso desde el panel, recorrido Chrome y evidencia. El resultado del push se comprueba contra el SHA remoto al entregar. Sin PR, merge ni despliegue; revisión humana e integración pendientes. Al integrar con C-07/C-08 se deben conservar los accesos que esas PR añaden en el panel.

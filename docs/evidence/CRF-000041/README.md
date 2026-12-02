# CRF-000041 — calendario diario persistido

Implementación solicitada por David el 1 de diciembre de 2026, America/Guayaquil,
en `feature/CRF-000041-cobertura-hoja-ruta`, sobre `a826b61`. David confirmó el
ejemplo y asumió el desarrollo. La ampliación a horarios de Frecuencias también
fue autorizada por él en la conversación; su registro formal en el portal sigue
pendiente. Implementación y pruebas asistidas por Codex. El calendario ya consta
en el commit `101707f`; la corrección posterior de regresión se prepara sobre ese
commit, sin crear otro commit ni ejecutar push, merge o despliegue. La revisión
humana independiente sigue pendiente.

## Resultado funcional comprobado

- Generación automática con todas las frecuencias y buses activos del grupo.
- Mínimo B >= F + 2; sin frecuencias no se genera. Los buses adicionales agregan
  descansos, sin un mínimo fijo de cuatro buses.
- Ejemplo de David reproducido: dos frecuencias registradas, dos descansos,
  cuatro buses y cuatro días. La matriz inicial es `[1,4,3,2]`, `[2,1,4,3]`,
  `[3,2,1,4]`, `[4,3,2,1]`.
- Intercambios por día en el borrador y validación de unicidad por día y fila.
  Los cambios se guardan con revisión y auditoría, y sobreviven a una recarga.
- La confirmación usa tarifas e inventarios existentes y produce ocho viajes
  comerciales, ningún viaje de descanso. La definitiva queda en solo lectura.
- Horarios reales de Frecuencias, incluidas paradas, sin pedirlos en cada celda.
  Alta con horario completo y pantalla para completar una vez los históricos.
- Protección por sesión, rol, cooperativa y CSRF; conflicto entre guardados de
  una misma revisión; rechazo de bus inactivo y catálogo cambiado sin escritura
  parcial. Migración nueva reversible en vacío y protegida con datos reales.

## Entorno

Node 24.22.2; PostgreSQL 16.13-alpine en contenedor exclusivo con almacenamiento
temporal en memoria y puerto loopback. Bases `busesuta_test`, `crf41_browser_test`
y `crf41_base_test`, siempre con sufijo `_test`. Datos y credenciales ficticios;
no se leyó `.env` ni se utilizó la base interactiva. Chrome con perfil efímero,
API arrancada mediante `server.start` y frontend servido con proxy HTTP local.
La imagen Nginx no se construyó ni se desplegó en un entorno compartido.

## Evidencia final

| Verificación | Resultado | Evidencia |
|---|---|---|
| Frontend completo | 586/586 | [frontend-tests.log](frontend-tests.log) |
| Pruebas específicas backend | 191/191, 15 suites; incluyen diez integraciones reales | [focused-final.log](focused-final.log) |
| ESLint backend/frontend | Superado | Registros de lint |
| Prettier backend y diff check | Superados | Registro de formato y revisión local |
| Chrome real, API y PostgreSQL | Generación, edición, guardado, recarga, tarifas y confirmación superados | [browser.log](browser.log), [reporte](browser/report.json) |
| Escritorio y móvil | 1280 y 375 píxeles; tabla desplazable sin desbordamiento horizontal de la página | [escritorio](browser/calendario-1280.png), [móvil](browser/calendario-375.png) |
| Horarios en interfaz real | Alta de frecuencia con llegada/paradas y configuración de histórico superadas | browser/report.json |

Los selectores de la matriz tienen ancho mínimo para conservar su contenido en
móvil; el calendario dispone de desplazamiento horizontal. Se revisaron las
capturas. No se atribuyen pruebas con lectores de pantalla ni con usuarios reales.

La prueba reproducible es `frontend/tests/route-rotation-smoke.cjs`. Solo acepta
la base desechable `crf41_browser_test`, elimina sus fixtures al reiniciar el
escenario, inicia/cierra su API y navegador y usa exclusivamente datos ficticios.
Variables necesarias: `NODE_ENV=test`, `DATABASE_URL` apuntando a esa base temporal
y, en Windows, `BROWSER_BIN` con la ruta del Chrome instalado. Desde la raíz:

```text
node frontend/tests/route-rotation-smoke.cjs
```

## Antecedentes de la regresión general

Antes de esta corrección, la ejecución unitaria completa registró **2.420/2.421**, con un fallo en
`tests/unit/server.test.js`: espera una composición de Frecuencias sin el puerto
de grupos que ya utiliza el servidor de la base. El mismo fallo se reprodujo
extrayendo `HEAD` original `a826b61` a un directorio temporal, sin modificarlo.
[Contraste unitario de la base](base-unit.log). No se retiró el puerto requerido
ni se debilitó esa prueba.

La integración completa ejecutada durante el cambio terminó **565/823**, con
258 fallos y 27 suites fallidas. La mayor parte de los diagnósticos señala
fixtures que insertan frecuencias sin `bus_group_id` tras la migración anterior
`1794420000000-link-frequencies-to-bus-groups`. Hay además diferencias de esquema
en el catálogo, timeouts al revertir migraciones y una comprobación de reloj de
recuperación de contraseña que difirió dos milisegundos.
[Salida completa](backend-integration.log).

Se reprodujeron **28/28 fallos** de `renewals.test.js` y
`frozen-route-sheet-tariff.test.js` sobre la base original en otra base temporal.
[Contraste de integración de la base](base-integration.log). No se ejecutó la
integración completa sobre esa copia: no se afirma que los otros 230 fallos
tengan todos la misma causa ni que sean todos anteriores a esta implementación.

El catálogo unitario se actualizó a las 44 migraciones reales, conservando su
prefijo histórico y su lista explícita. La comparación de filas históricas de
Frecuencias comprueba que el nuevo `schedule` sea NULL, sin inventar horarios;
las comprobaciones de los campos anteriores se mantienen. Se añadió una prueba
propia de actualización que conserva exactamente una frecuencia histórica.

La regresión completa de integración anterior precede a las cuatro últimas
integraciones propias y al ajuste de comparación del campo nuevo del catálogo.
En ese incremento no se volvió a ejecutar toda la integración después: se ejecutó la verificación
específica final de 191 pruebas y el recorrido completo en Chrome. No presentar
los 565/823 como una ejecución final de toda la versión actual ni declarar CI
en verde a partir de esa ejecución anterior. La revisión humana sigue pendiente.

## Corrección posterior de la tercera prueba

David solicitó corregir la regresión general. Se adaptaron los fixtures para
asociar cada frecuencia al grupo de su cooperativa y se completaron los puertos
públicos de los proveedores de prueba. La actualización del catálogo comprueba
explícitamente el grupo histórico asignado y la ausencia de horarios inventados,
manteniendo la comparación de los demás datos.

Las pruebas de reversión identifican su migración por nombre y reutilizan el
diagnóstico con el migrador real en un único proceso. Cada down conserva su
transacción y sus protecciones; se comprueban todos los pasos y el historial
restante. Esto elimina el coste de iniciar Node decenas de veces sin aumentar
timeouts ni eludir rechazos por datos reales. Las tablas, asientos y datos
históricos se siguen comprobando antes y después de revertir y reaplicar.

La vigencia del token se contrasta entre dos lecturas del reloj de PostgreSQL,
que calcula la expiración, evitando comparar relojes distintos. En fotos se usa
`Buffer.equals` para comprobar exactamente todos los bytes del archivo de cinco
millones de bytes, en lugar de convertirlos en millones de propiedades para una
comparación de objetos. Sus 18 casos se comprobaron en 1,589 segundos.

No se modifica código de negocio ni migraciones existentes, ni se eliminan casos
o comprobaciones de integridad. El diagnóstico inicial de este incremento se
interrumpió después de identificar los problemas de preparación; no constituye
una ejecución completa ni un resultado aprobado. La ejecución final parte de
una base nueva `crf41_regression_final_test` en PostgreSQL efímero.

## Alcance de la verificación y límites

Los contratos manuales e históricos se conservan; el calendario es un modo
explícito de programación. Los clientes antiguos de Frecuencias pueden seguir
creando registros pendientes de horario; el nuevo generador exige completarlos.
No se modifica la sustitución de hojas definitivas ni los pasajeros; corresponde
a CRF-000049. No se certifica una compra nueva completa desde el buscador: sí se
comprobó que los viajes confirmados están disponibles en la consulta pública.

La migración `1794430000000-daily-route-rotation` protege horarios y calendarios
reales frente a `down`. Una reversión con datos requiere preservar la operación
y evaluar compatibilidad o corrección hacia adelante; nunca borrar la información
para poder revertir el esquema.

Los contenedores y servidores temporales se retiran al finalizar. Solo quedan
archivos de evidencia con fixtures ficticios. La revisión final del CCC debe
realizarla otro integrante porque David participa ahora como desarrollador.
Los [campos preparados para el expediente](campos-ccc.md) no fueron registrados
automáticamente en el sistema de Control de Cambios.

## Resultado final de la regresión — 1 de diciembre de 2026

**Tercera prueba: Superada en la versión local verificada.** `npm test` terminó
con código 0: 2.421/2.421 unitarias (140 suites) y 827/827 integraciones
(80 suites, 647,443 segundos). Frontend: 586/586. Lint backend/frontend y
formato backend superados. No hay pruebas omitidas en la ejecución completa.

[Salida completa del backend](regression-backend-final.txt) y
[resultado y huellas de los archivos comprobados](regression-results.json).
La ejecución incluye arranque real de la API en las integraciones; no se repitió
el recorrido de Chrome del incremento anterior porque solo cambiaron pruebas.
Estos resultados reemplazan el estado pendiente de regresión, conservando sus
antecedentes. Revisión humana, registro en el portal e integración pendientes.

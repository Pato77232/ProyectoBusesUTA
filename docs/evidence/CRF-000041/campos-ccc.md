# CRF-000041 — cambios del expediente para David/CCC

Valores preparados para copiar. No se modificó el portal ni se registró una
aprobación. Mantener el historial de pruebas y decisiones anteriores.

## Asignación y alcance

**Desarrollador asignado:** David, según su decisión expresa de asumir el trabajo.
Actualizar la asignación mediante el flujo disponible del expediente; no atribuir
a Leslie estos cambios nuevos ni borrar su trabajo previo.

**Módulos afectados y autorizados:** Hojas de ruta y Frecuencias. En Frecuencias,
la autorización se limita a registrar y consultar horarios de llegada y paradas,
reutilizados por la generación. No incluye modificar identidades ANT ni cambios
en Flota, Reservas, Pagos o Boletos.

**Tipo y entorno:** Normal; Desarrollo. No convertirlo en emergencia o simulacro.

**Enlace de especificación:** docs/specs/CRF-000041.md de la rama
feature/CRF-000041-cobertura-hoja-ruta. Mantener la PR #174 como referencia de la
rama; añadir el commit real después de que David lo cree.

## Cambio solicitado

Generar automáticamente una hoja de ruta con todas las frecuencias registradas
activas y todos los buses activos del grupo. Con F frecuencias registradas y B
buses se exige B >= F + 2. El calendario contiene B días y B posiciones: F
comerciales y B - F descansos de día completo, sin registrar los descansos como
frecuencias ANT. Cada bus ocupa una sola posición por día y recorre cada fila una
vez por ciclo. El administrador de cooperativa puede editar y guardar el borrador
y confirmarlo como hoja definitiva. Los horarios se toman de las frecuencias y
solo se publican viajes comerciales, con las tarifas e inventarios verificados.

## Resultado esperado

La cooperativa obtiene un calendario completo, editable y persistido, sin celdas
vacías, buses duplicados en un día ni menos de dos posiciones de descanso. Si
faltan buses, el sistema informa la cantidad y no genera la hoja; si no existen
frecuencias activas del grupo, tampoco permite generarla. Al confirmar se habilitan
los viajes comerciales; los descansos no generan ventas.

## Especificación técnica

Extender la programación de Hojas de ruta con una matriz de rotación persistida y
validada en el backend. Conservar DRAFT para borrador y PUBLISHED para definitiva,
el control de revisión, aislamiento por cooperativa, auditoría y publicación
atómica de tarifas e inventario. Incorporar horarios explícitos de llegada y
paradas en Frecuencias; completar los pendientes una sola vez mediante su API
pública protegida. Nueva migración 1794430000000-daily-route-rotation, sin editar
migraciones existentes y con reversión protegida contra pérdida de datos.

## Criterios de aceptación actualizados

1. Se cargan automáticamente todas las frecuencias y buses activos del grupo.
   Sin frecuencias o con menos de F + 2 buses se impide generar y se informa la
   causa y la cantidad faltante.
2. Se genera y guarda una tabla B por B con B - F descansos de día completo,
   mínimo dos; cada bus aparece una vez por día y una vez por fila durante el
   ciclo. Los cambios del borrador se validan y se conservan al recargar.
3. La hoja pasa de borrador a definitiva mediante confirmación del administrador,
   reutilizando horarios de Frecuencias y tarifas de la hoja. Solo sus servicios
   comerciales se publican para venta y la definitiva conserva su información.

## Condición C1 y acuerdo funcional

Registrar como respuesta real de David: no existe un mínimo fijo de cuatro buses.
El mínimo depende de las frecuencias registradas activas: F + 2. Los descansos son
de día completo y se incluyen en la matriz, sin insertarlos en el catálogo de
frecuencias. Si sobran buses, aumentan los descansos; filas, buses y días tienen
la misma cantidad. La rotación avanza una fila al día. Ejemplo: dos frecuencias y
cuatro buses producen cuatro días, dos filas comerciales y dos de descanso.

No marcar C1 resuelta en el portal hasta adjuntar este acuerdo y actualizar el
alcance y los criterios. Su comprobación administrativa corresponde a David/CCC.

## Autorización de la ampliación, si el portal exige registrar desviación

**Decisión propuesta:** Autorizada.

**Justificación:** Se autoriza ampliar CRF-000041 a Frecuencias únicamente para
configurar horarios reales de llegada y de paradas, necesarios para confirmar
la hoja y publicar viajes sin inventar tiempos. David confirmó esta ampliación
en la conversación. La hoja reutiliza dichos horarios y conserva la identidad
de las frecuencias y las ventas históricas.

No inventar un ID DES: utilizar el que genere el expediente cuando se registre.

## Actividad nueva

Implementé el calendario rotativo automático de CRF-000041 con carga de recursos
activos del grupo, descansos variables, edición del borrador, guardado y recarga,
validación en backend y confirmación comercial. Incorporé los horarios faltantes
de Frecuencias mediante su contrato público. Las pruebas específicas y el
recorrido de Chrome están documentados en docs/evidence/CRF-000041/README.md.
La nueva ejecución general está superada: 2.421 unitarias, 827 integraciones y
586 pruebas frontend, con lint y formato aprobados; véase regression-results.json.

## Rollout

1. Registrar el acuerdo funcional, la asignación a David y la ampliación autorizada.
2. Aplicar la nueva migración en un entorno de pruebas aislado. Completar horarios
   de las frecuencias con datos reales, sin rellenarlos automáticamente.
3. Verificar generación, edición, guardado/recarga y confirmación; conservar las
   evidencias de la regresión superada antes de integrar.
4. Actualizar PR #174 hacia develop con el commit final y obtener revisión humana
   independiente. David no debe aprobar su propio trabajo como desarrollador.
5. Integrar y desplegar en QA según el proceso aprobado, después de la revisión
   Conforme. No consta que estos pasos ya se hayan realizado.

## Backout

Antes de disponer de datos nuevos, revertir el cambio y la migración en el entorno
de pruebas y reaplicar la versión anterior. Si existen horarios o calendarios
reales, no ejecutar down ni borrar datos: la migración lo rechaza. Preservar hojas,
viajes, tarifas, inventarios y reservas; verificar compatibilidad de la versión
anterior antes de revertir código. Si no puede conservar su operación, preparar
una corrección hacia adelante con evidencia, en lugar de una reversión destructiva.

## Pruebas y revisión

Abrir o actualizar la ronda que corresponda después de registrar el alcance,
conservando las ejecuciones anteriores. Adjuntar evidencia del nuevo incremento,
sin presentarla como prueba de la versión previa.

**Resultado general que puede registrarse con la evidencia actual:** Pruebas
superadas en la versión local verificada. Registrar una nueva ejecución o ronda,
sin convertir los fallos históricos en resultados aprobados. La tercera prueba
de regresión terminó con `npm test` en código 0: 2.421/2.421 unitarias y 827/827
integraciones; frontend 586/586; lint backend/frontend y formato backend superados.
Adjuntar regression-results.json y regression-backend-final.txt.

La revisión Conforme y la aprobación de la PR quedan pendientes de otro
integrante, porque David participa como desarrollador. El portal no se modificó.

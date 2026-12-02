# Paquete de demostración C-20

Datos ficticios de CRF-000055. Se preparan aquí; la carga del entorno de demostración se coordina mediante CRF-000057.

| Grupo | Unidades base | Adicionales | Total activo previsto | Asientos por unidad |
|---|---:|---:|---:|---:|
| Rutas largas | 2 | 2 | 4 | 46, dos VIP |
| Cantonales | 2 | 0 | 2 | 24, sin baño |
| Urbanos/rurales | 2 | 0 | 2 | 20, sin baño |

Identificadores reservados: DTA-5501 a DTA-5508, unidades 5501–5508 y VIN ficticios `DEMO055…`. Los tres grupos y las dos plantillas propias empiezan por `DEMO C55`. No hay usuarios, contraseñas, documentos personales ni datos comerciales reales en el manifiesto.

## Preparar y revisar sin conectar una base

Desde la raíz del repositorio:

```sh
node backend/scripts/prepare-demo-fleet.js --plan
```

La salida muestra conteos y requisitos de catálogo; el detalle de cada unidad está en `manifest.json`. El comando no lee `.env`, no abre conexiones, no carga datos y rechaza opciones como `--apply` o argumentos de credenciales. Una instalación nueva necesita primero las migraciones normales del proyecto, cooperativa y sesión administrativa válidas.

`bus-demo.svg` es una ilustración propia con rótulos vectoriales que indican que la unidad es ficticia y que la imagen no es una fotografía. Se rasteriza a PNG con Sharp, dependencia existente, antes de registrar los buses. No representa un vehículo físico. Las plantillas cantonales/urbanas se crean con las APIs existentes; no se altera ninguna plantilla de producción. El paquete no se copia automáticamente a la imagen del backend: el ejecutor de demostración debe disponer del checkout/artefacto o montar el paquete explícitamente.

## Uso programático en C-57

La biblioteca `backend/scripts/demo-fleet/load.js` exporta `loadDemoFleet` y `verifyDemoFleet`. Recibe un cliente con `request(path, { method, data, formData })`, autenticado como administrador de cooperativa y con protección CSRF. El cliente no forma parte del manifiesto; el destino, las credenciales y la autorización de carga se resuelven al preparar C-57.

```js
const result = await loadDemoFleet({
  client,
  permit: { demoOnly: true, expectedCooperativeId: cooperativeIdConfirmado },
  catalogMode: 'required',
});
```

- `legacy`: contrato anterior a CRF-53. Se elige expresamente en ensayos de la base actual; no es una recuperación automática ante un fallo.
- `required`: después de integrar CRF-53. Administración General debe haber creado/activado la marca y las tres opciones ficticias que muestra `--plan`. Se resuelven sus UUID desde la API; nunca se inventan ni se gestionan catálogos globales desde la cooperativa.
- `permit.demoOnly` y la cooperativa esperada son obligatorios. La identidad debe coincidir con la sesión y se vuelve a comprobar antes de las escrituras. C-57 debe confirmar además el entorno y destino de demostración: la biblioteca no certifica el entorno de un cliente que recibe del ejecutor.

La verificación es de solo lectura:

```js
const report = await verifyDemoFleet({
  client,
  permit: { demoOnly: true, expectedCooperativeId: cooperativeIdConfirmado },
});
```

Una verificación incompleta o con unidades inactivas falla; no declara el paquete listo basándose únicamente en los grupos existentes.

## Repetición, colisiones y recuperación

Ejecutar una carga a la vez por cooperativa. La repetición secuencial reutiliza registros compatibles y no añade imágenes ni versiones. No hay bloqueo distribuido entre ejecutores; las APIs actuales no garantizan unicidad de nombre de plantilla entre dos cargas simultáneas.

Se revisan primero las colisiones visibles de grupo/placa/VIN/unidad, las plantillas y los catálogos requeridos. Una coincidencia incompatible se rechaza; no se borra, reasigna, reactiva ni sobrescribe. Los identificadores globales que pertenezcan a otro tenant siguen protegidos por el backend y no se consultan globalmente para revelar su propietario.

Si una petición falla, `confirmedChanges` indica las creaciones cuya respuesta se confirmó. No equivale al número total de efectos posibles si se perdió la respuesta después de guardar. Volver a leer y repetir con la misma identidad permite recuperar los registros compatibles. No existe una transacción entre todas las peticiones HTTP ni se intenta compensar borrando buses/asientos.

Para comprobar una hoja se necesitan también frecuencias, programación fechada, continuidad/traslados y tarifa válidos. C-20 demuestra esa publicación en pruebas aisladas; no crea servicios comerciales en el entorno de demostración ni cambia las reglas de Hojas de ruta.

Spec y decisiones: `docs/specs/CRF-000055.md`. Evidencias y resultados: `docs/evidence/CRF-000055/README.md`. La condición formal del CCC sobre datos de prueba frente a regla permanente permanece pendiente.

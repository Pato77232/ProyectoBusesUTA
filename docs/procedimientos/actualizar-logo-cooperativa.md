# Procedimiento estándar: actualizar el logo de una cooperativa

Origen: CRF-000066 (A-01), condición C2 del CCC. Tras su primera ejecución autorizada, este
procedimiento se usa como **cambio estándar**: no necesita una nueva evaluación del CCC mientras
se siga tal como está escrito. Si algún paso no se puede cumplir, se abre un CRF normal.

## Quién lo ejecuta

El **administrador de la cooperativa** (`COOPERATIVE_ADMIN`) desde su propia sesión. Nadie más
puede cambiar el logo de una cooperativa: la aplicación toma la cooperativa de la sesión, no de un
formulario.

## Antes de empezar

1. Tener el nuevo logo en **PNG o JPEG**, de **hasta 1 MB** y **hasta 2000 × 2000 px**.
2. Revisar que el archivo sea el definitivo (nombre y colores correctos de la cooperativa).

## Pasos

1. Iniciar sesión como administrador de la cooperativa.
2. Abrir **Perfil de la cooperativa** (`/pages/perfil-cooperativa.html`).
3. En la sección **Logo**, elegir el archivo en **Nuevo logo** y pulsar **Subir logo**.
   - La aplicación guarda automáticamente el logo que estaba vigente como **logo anterior**.
4. Comprobar el mensaje «Logo actualizado.» y la vista previa del nuevo logo.

## Verificación visual

1. **Panel:** abrir **Operaciones de la cooperativa** (`/pages/operaciones-cooperativa.html`) y
   comprobar que la cabecera muestra el nuevo logo.
2. **Búsqueda:** abrir **Buscar viajes** sin sesión y buscar una ruta con viajes publicados de la
   cooperativa cuyo bus no tenga foto; el resultado muestra el nuevo logo (C-27 usa la foto del
   bus primero y, si no hay, el logo).
3. Si el logo no se ve bien, restituir el anterior (siguiente sección).

## Restitución del logo anterior

1. En **Perfil de la cooperativa**, sección **Logo anterior**, revisar la vista previa.
2. Pulsar **Restituir logo anterior** y confirmar.
3. Comprobar el mensaje «Se restituyó el logo anterior.» y repetir la verificación visual.
4. El logo que se reemplazó queda ahora como anterior: si la restitución fue un error, se puede
   restituir de nuevo.

## Qué no hacer

- No cargar logos de otra cooperativa ni compartir la sesión de administrador.
- No editar la base de datos a mano: la restitución se hace solo desde la pantalla o la API
  `POST /api/v1/cooperatives/me/logo/restore`.

## Registro

Cada ejecución estándar se anota en el expediente del CRF correspondiente (fecha, cooperativa,
resultado de la verificación visual y, si hubo, la restitución).

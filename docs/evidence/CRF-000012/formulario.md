# C-12 / CRF-000012 — textos para el formulario

30 de noviembre de 2026. Issue #134, PR #165, commit probado `519c312970e7b65991bb0a7c4399f045d71776c4`. Ejecución automatizada asistida por Codex solicitada por Pablo; no atribuye una prueba manual ni aprobación humana.

Registra los cuatro bloques por separado. En el desplegable de criterio selecciona el texto equivalente. En Estado usa Aprobada/Superada según las opciones reales del software. Las rutas de evidencia pertenecen a `docs/evidence/CRF-000012/`, salvo las rutas de código, que corresponden al commit probado de la PR.

## Registro 1

**Nombre de la prueba:** C12-PA-01 · Flujo de alta en dos pasos.

**Criterio que verifica:** El formulario tiene dos pantallas: datos de la cooperativa y cuenta del administrador.

**Descripción:** Abrir Cooperativas como SYSTEM_ADMIN; revisar el paso inicial, avanzar con datos válidos y volver al primero. Revisar a 360 y 1280 píxeles.

**Resultado esperado:** Se muestra únicamente el paso correspondiente; el segundo solicita correo, contraseña y confirmación. Volver conserva los datos de la cooperativa.

**Resultado obtenido:** Chrome comprobó ambos pasos, foco en el correo al avanzar, conservación de los datos al volver y ausencia de desbordamiento horizontal.

**Estado:** Aprobada (o equivalente disponible).

**Evidencia:** paso-1-360.png; paso-2-1280.png; browser-report.json. Base 519c312, ejecución del 30/11/2026.

**Observaciones:** Datos ficticios y stack QA aislado. La instancia interactiva y los cambios locales anteriores no se modificaron.

## Registro 2

**Nombre de la prueba:** C12-PA-02 · Validación antes de avanzar.

**Criterio que verifica:** El botón Siguiente pasa a la segunda pantalla solo si la primera es válida.

**Descripción:** Intentar avanzar con nombre vacío, RUC corto y correo de contacto inválido. Luego completar datos válidos y pulsar Siguiente; comparar registros de la base antes y después.

**Resultado esperado:** Los datos inválidos impiden avanzar y señalan qué corregir. Los válidos permiten el paso 2 sin guardar aún cooperativa ni administrador.

**Resultado obtenido:** Los tres intentos inválidos permanecieron en el paso 1; con datos válidos se abrió el paso 2. Los conteos de cooperativas y usuarios permanecieron iguales.

**Estado:** Aprobada (o equivalente disponible).

**Evidencia:** browser-report.json; frontend/tests/admin/cooperative-registration.test.js. Base 519c312, ejecución del 30/11/2026.

**Observaciones:** Datos ficticios y stack QA aislado. La instancia interactiva y los cambios locales anteriores no se modificaron.

## Registro 3

**Nombre de la prueba:** C12-PA-03 · Guardado conjunto y acceso del administrador.

**Criterio que verifica:** Al finalizar se guardan la cooperativa y el administrador juntos.

**Descripción:** Completar los dos pasos, confirmar la contraseña y finalizar. Consultar PostgreSQL y después iniciar sesión mediante API con el administrador creado.

**Resultado esperado:** Se crea una cooperativa y una cuenta COOPERATIVE_ADMIN vinculada a su ID; se informa el éxito, se limpian contraseñas y la cuenta puede iniciar sesión.

**Resultado obtenido:** Se añadió exactamente una cooperativa y un usuario, con una vinculación válida y rol correcto. La pantalla informó el alta, limpió ambas contraseñas y el inicio de sesión de la cuenta nueva fue exitoso.

**Estado:** Aprobada (o equivalente disponible).

**Evidencia:** alta-completa-360.png; browser-report.json; backend/tests/integration/cooperatives.test.js. Base 519c312, ejecución del 30/11/2026.

**Observaciones:** Datos ficticios y stack QA aislado. La instancia interactiva y los cambios locales anteriores no se modificaron.

## Registro 4

**Nombre de la prueba:** C12-PA-04 · Reversión del alta ante un fallo.

**Criterio que verifica:** Si falla el guardado no queda ninguno de los dos registrado.

**Descripción:** Intentar finalizar con correo de administrador ya ocupado y comprobar la base. Repetir con RUC ocupado y un correo nuevo. Probar además confirmación de contraseña distinta.

**Resultado esperado:** El conflicto de correo revierte la cooperativa nueva; el RUC duplicado no crea la cuenta nueva. No quedan registros parciales y los datos existentes se conservan. La confirmación incorrecta no envía un alta válida.

**Resultado obtenido:** Chrome y las consultas PostgreSQL comprobaron que los conteos permanecieron iguales en los conflictos de correo y RUC. El correo ocupado mostró el error; el RUC ocupado devolvió al paso 1. La confirmación distinta no creó registros.

**Estado:** Aprobada (o equivalente disponible).

**Evidencia:** browser-report.json; backend/tests/integration/cooperatives.test.js. Base 519c312, ejecución del 30/11/2026.

**Observaciones:** Datos ficticios y stack QA aislado. Se verifica reversión ante conflictos reales de integridad; no se simuló una caída del motor durante COMMIT.

## Resultado general — cuadro derecho

**Resultado:** Todas superadas (los cuatro criterios de aceptación de C-12).

**Incidencia detectada:** Dejar vacío para los criterios de aceptación: no se detectaron fallos funcionales en ellos.

**Con fallos, enviar a:** No aplica.

**Observaciones:** Se verificaron satisfactoriamente los cuatro criterios de aceptación: formulario en dos pasos, validación antes de avanzar, guardado conjunto de cooperativa y administrador y reversión ante conflictos de guardado. Pruebas ejecutadas sobre el commit 519c312 mediante Chrome y PostgreSQL aislados, con asistencia de Codex. El reporte técnico conserva un fallo adicional de la suite de regresión, fuera de estos criterios. Pendiente revisión humana.

El smoke antiguo test:admin tiene una espera de login desactualizada documentada en TENANTS-02. Para esta ejecución se usó el recorrido específico conservado en esta carpeta, con autenticación real por API. No se declara aprobado ese smoke heredado.

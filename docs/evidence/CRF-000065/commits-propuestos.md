# División de commits autorizada

Commits locales autorizados por Pablo en esta conversación. No se hizo push. Todos los mensajes llevan en el cuerpo `Refs: docs/specs/CRF-000065.md`.

1. `feat(publicidad): gestiona acuerdos y rutas planificadas`
   - Commit `6a05d6b`. Migraciones de publicidad y catálogo; módulo `advertising`; API pública de selección de viajes en `route-sheets`; composición en app/servidor.
   - Pruebas de dominio, selección, concurrencia, HTTP, helpers y expectativas del catálogo. Los ajustes de TRUNCATE únicamente agregan las tablas referenciadas por el esquema nuevo; no eliminan comprobaciones ni usan CASCADE adicional.
2. `feat(busqueda): prioriza e identifica rutas patrocinadas`
   - Commit `08c33e2`. Prioridad antes del límite en la consulta pública; proyección y orden; etiqueta en próximas salidas; pruebas de orden y límite. Incluye el campo patrocinado en la tarjeta del comprador.
3. `feat(publicidad): agrega la interfaz de gestión de patrocinios`
   - Commit `95f65a1`. Página y controlador de publicidad, enlaces de los dos paneles, copia de la página en Docker.
4. `docs(publicidad): documenta decisiones y resultados de la CRF-000065`
   - Spec, estado y evidencia. La aprobación del CCC es de la CRF; la implementación tiene revisión humana pendiente.

Antes de integrar en develop habrá que conciliar catálogo/migraciones, pruebas del catálogo, Dockerfile, paneles y estado del proyecto. La comprobación remota encontró las PR #193 y #195 integradas. Esta división corresponde a la base local f581359; no implica compatibilidad ya verificada con develop 96b4afc.

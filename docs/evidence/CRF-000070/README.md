# CRF-000070 — Verificación documental

Fecha: 4 de diciembre de 2026. Base: `78bb4ad`. Rama: `feature/CRF-000070-citacion-y-mejora-readme`. Commits locales autorizados por Pablo; revisión humana y publicación pendientes.

## Resultados por criterio

| Criterio | Comprobación y resultado |
|---|---|
| 1. Citación válida | `uv tool run --from cffconvert cffconvert --validate -i CITATION.cff`: salida 0, «Citation metadata are valid according to schema version 1.2.0.» Autoría y orden confirmados por Pablo en el chat; GPL-3.0-only contrastada con backend/package.json y LICENSE; URL del repositorio confirmada. |
| 2. Coherencia | README enlaza CITATION.cff; mismos cinco autores y versión 1.0.0. La opción de GitHub se explica para la rama predeterminada; no se afirma que ya esté publicada. |
| 3. Organización | Portada, cuatro insignias, captura, índice y nueve secciones documentales presentes. Imagen con texto alternativo; enlaces descriptivos. |
| 4. Archivos vigentes | 30 referencias locales del README resueltas a archivos/directorios existentes. Scripts npm contrastados con ambos package.json. Node 24 y PostgreSQL 16 contrastados con manifiesto y Compose; puertos y comandos revisados contra Compose y dev.cjs. Versión/fecha contrastadas con CHANGELOG (1.0.0, 2026-12-04). No se ejecutó un nuevo despliegue ni el arranque completo. |
| 5. Insignias | Las cuatro URLs respondieron correctamente mediante curl y devolvieron SVG. Sus textos corresponden a licencia, versión declarada, Node y PostgreSQL. No muestran resultados de CI ni certificaciones. No se comprobó todavía su renderizado en una publicación de GitHub. |
| 6. Alcance | Revisión del diff y `git diff --check`: sin errores de espacios; solo README, CITATION.cff, captura, CONTRIBUTING y guías de proceso autorizadas, spec, evidencia y fila de estado de esta tarea. Sin cambios de software, dependencias, workflows ni versiones. |

## Procedencia de la captura

Página de inicio proporcionada por Pablo en esta conversación; copiada sin modificar a `docs/images/transviaje-inicio.png`. Dimensiones verificadas con `sips`: 2602 × 1356. Comparación binaria con el original aprobada.

SHA-256: `01570fc5f2e4fff8afd835798392f83f37b694222c7403c6987d0c66e7cfc54b`.

## Herramientas y límites

Ajuste solicitado por Pablo: el README indica que se logró guardar el boleto en Google Wallet con una cuenta. Por petición posterior de Pablo se eliminó la frase sobre otras cuentas. Esta precisión procede de su confirmación; no se ejecutó una nueva prueba de Wallet en esta tarea.

`cffconvert` se ejecutó con uv en un entorno externo al repositorio; no se añadieron dependencias al proyecto. El primer intento de consultar las insignias con urllib falló por el almacén de certificados del Python local; se repitió con curl y TLS activo, con resultado satisfactorio.

No se ejecutaron lint, formato ni suites funcionales backend/frontend: el cambio es documental, no hay node_modules en este checkout y la verificación se limita a documentación. Esto no acredita el estado global de las pruebas ni una nueva release. La propuesta 1.1.0 sigue siendo una propuesta de gestión.

## Referencias utilizadas

- [GitHub: README](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes).
- [GitHub: archivos de citación](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-citation-files).
- [Citation File Format](https://citation-file-format.github.io/).
- [FastAPI: ejemplo de organización de README](https://github.com/fastapi/fastapi/blob/master/README.md); se tomó como referencia de estructura, sin copiar contenido.

Asistencia de IA: Codex ayudó a redactar y verificar documentación. No sustituye la revisión humana.

## Actualización del proceso de contribución

Pablo autorizó el plan de corrección de CONTRIBUTING y las referencias relacionadas. Se distinguieron la primera etapa con IDs locales y la adopción posterior del software de control de cambios y GitHub Issues, sin fijar una fecha ni composición del CCC. No se renombraron tareas antiguas ni se modificaron sus evidencias.

Archivos revisados: CONTRIBUTING.md, AGENTS.md, docs/conventions.md, docs/flujo-codex.md y docs/equipo-y-acuerdos.md. Se actualizó la relación entre CRF, issue, spec, rama, pruebas y PR. Ejemplo real: CRF-000070 / issue #208.

Verificación: 27 referencias locales de estas guías y la spec resuelven correctamente; diff revisado y `git diff --check` sin errores. Solo cambios documentales; no se ejecutaron pruebas de software adicionales.

## Commits autorizados

Pablo solicitó crear los cuatro commits propuestos. Se crearon `b454017` (citación), `a8587b1` (README y captura) y `1db7ddc` (guías del proceso). Esta actualización de spec, evidencia y estado constituye el cuarto commit de trazabilidad. No se ejecutó push ni se declara integración o revisión humana aprobada.

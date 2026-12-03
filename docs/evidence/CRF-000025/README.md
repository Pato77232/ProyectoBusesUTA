# CRF-000025 (C-25) · Organización del contenido, la interfaz y la experiencia de usuario

- **Solicitud:** issue #147. Módulo autorizado: «Configuración de la aplicación». Responsable: Edwin.
- **Rama:** `feature/CRF-000025-organizacion-contenidos-interfaz`, desde `develop` `a4ce8d6`.
- **Decisiones aprobadas por Edwin (02/12/2026):** D1 menú compartido por rol; D2 Administración General agrupada por tema; D3 tareas frecuentes a un clic; D4 verificación con pruebas unitarias y prueba de humo en navegador por rol.

## Qué cambió

| Cambio | Archivos |
|---|---|
| Menú único por rol (`ROLE_MENUS`): panel, temas y opciones de cada rol. En una página del rol muestra el panel y las opciones de su tema; en una página ajena solo ofrece volver al propio panel; sin sesión queda oculto. | `frontend/src/shell/role-nav.js`, `frontend/src/shell/role-nav-page.js` |
| El menú sustituye a los enlaces ad hoc de 21 páginas internas, por ejemplo «Iniciar sesión» en Mis boletos, «Mi cuenta» hacia el login en Tipos de asiento, o la navegación copiada del oficinista. | `frontend/pages/*.html` |
| Administración General: título propio y tres temas (Cooperativas, Usuarios, Catálogos). | `frontend/pages/cooperativas.html` |
| A un clic: «Horarios de frecuencias» en el panel de operaciones; «Mis boletos» en Mi cuenta. | `operaciones-cooperativa.html`, `mi-cuenta.html` |
| La imagen sirve `src/shell` y `perfil-cooperativa.html`. Antes, el panel enlazaba a esa página pero el contenedor respondía 404. | `frontend/Dockerfile` |
| Lint, pruebas y script `test:role-nav`. | `frontend/eslint.config.js`, `frontend/package.json`, `frontend/tests/shell/role-nav.test.js`, `frontend/tests/role-nav-smoke.cjs` |

No cambia el backend ni los permisos: el menú es solo presentación y cada API sigue validando el rol y la cooperativa.

## Resultados

| Verificación | Resultado |
|---|---|
| `npm test` (frontend) | 645/645, incluidas 10 nuevas del menú ([pruebas-unitarias.txt](pruebas-unitarias.txt)) |
| `npm run lint` (frontend) | Sin errores |
| Prettier sobre los archivos nuevos | Sin avisos. Las páginas que ya no cumplían el formato en `develop` se dejaron igual. |
| `npm run test:role-nav` con la pila completa de `docker-compose.yml`, credenciales efímeras y Edge | Aprobado ([informe-navegador.json](informe-navegador.json)) |

Resultados de la prueba en navegador por criterio:

1. **Cada rol ve solo sus opciones.** Se recorrieron 3 páginas de Administración General, 11 del administrador de cooperativa, 3 del oficinista y 4 del cliente. Ningún enlace del menú pertenece a otro rol. En una página ajena, por ejemplo Mis boletos para un administrador, el menú solo ofrece «Panel: …» del rol propio. Sin sesión, el menú queda oculto y la página muestra su acceso al inicio de sesión.
2. **Tareas frecuentes a un clic.** Cada opción del menú del rol aparece como enlace en su panel, y todas las páginas internas incluyen el enlace al panel.
3. **Administración General por tema.** Tiene tres secciones: Cooperativas (registrar y cooperativas registradas), Usuarios (administradores) y Catálogos (marcas y chasis, catálogo geográfico).

Capturas en `capturas/`, a 1280 y 375 px, del panel y de una página interna de cada rol. No hay desborde horizontal en ninguna.

## Hallazgos

- H1. **Corregido en la ronda 1 a petición del CCC.** La imagen no copiaba `src/styles/cooperative-branding.css` (lo usan comprobantes, operaciones y perfil de la cooperativa) ni `src/styles/place-combobox.css` (portada y Buscar viajes), y en el contenedor respondían 404. Véase la sección siguiente.
- H2. `programar-hoja.html` solo se abre desde una hoja concreta (`?id=`). Por eso no tiene enlace directo en el menú, aunque se reconoce como parte de «Hojas de ruta».

## Corrección de la ronda 1 (revisión de David, 02/12/2026)

David marcó la revisión como «Requiere correcciones», con rollout «Cumplido con desviaciones». Pendiente: publicar los dos archivos de estilos desde el Dockerfile y comprobar que sus direcciones responden en una imagen reconstruida.

1. El `frontend/Dockerfile` copia `src/styles/cooperative-branding.css` y `src/styles/place-combobox.css`.
2. Se reconstruyó la imagen y se pidieron todos los recursos locales (CSS, JS e imágenes) que usan `index.html` y las páginas de `pages/`:
   - Antes, en `3280f8b`: 50 recursos, **2 con 404**, que eran justo los dos estilos ([recursos-antes.txt](correccion-ronda-1/recursos-antes.txt)).
   - Después: 50 recursos, **0 fallidos**. `cooperative-branding.css` y `place-combobox.css` responden 200 con `text/css` ([recursos-despues.txt](correccion-ronda-1/recursos-despues.txt)).
3. En Edge, con la imagen reconstruida, las hojas cargan y aplican reglas: `place-combobox.css` en la portada y en Buscar viajes (9 reglas), y `cooperative-branding.css` en comprobantes, operaciones y perfil de la cooperativa (10 reglas) ([hojas-de-estilo-navegador.txt](correccion-ronda-1/hojas-de-estilo-navegador.txt)).
4. `npm run test:role-nav` se repitió con la pila completa y volvió a aprobar los tres criterios, sin desbordes a 1280 ni a 375 px. Las capturas y `informe-navegador.json` se reemplazaron por las de esta corrida; ahora se ve la marca de la cooperativa en operaciones y comprobantes.
5. Frontend `npm test` 645/645 y `npm run lint` sin errores. No cambian pruebas, backend ni otros módulos.

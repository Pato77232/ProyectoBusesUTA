<p align="center">
  <img src="frontend/assets/brand/logo-transviaje.png" alt="Logo de transViaje" width="150">
</p>

<h1 align="center">transViaje</h1>
<p align="center"><strong>Tu viaje, elevado.</strong><br>Gestión y venta de pasajes interprovinciales en Ecuador.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-GPL--3.0--only-6647f0" alt="Licencia GPL-3.0-only"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/versi%C3%B3n-1.4.0-6647f0" alt="Versión declarada 1.4.0"></a>
  <a href="backend/package.json"><img src="https://img.shields.io/badge/Node.js-24-339933" alt="Node.js 24"></a>
  <a href="docker-compose.yml"><img src="https://img.shields.io/badge/PostgreSQL-16-4169e1" alt="PostgreSQL 16"></a>
</p>

transViaje reúne a cooperativas y pasajeros en una misma plataforma: busca tu ruta, elige tu asiento y lleva tu boleto contigo. Cada cooperativa administra sus operaciones con datos separados de las demás.

Desarrollado como proyecto académico de la carrera de Software de la **Universidad Técnica de Ambato (FISEI)**. El repositorio se llama `ProyectoBusesUTA`; la marca del software es **transViaje**.

![Página de inicio de transViaje: bienvenida, navegación y presentación del servicio](docs/images/transviaje-inicio.png)

## Contenido

- [Qué puedes hacer](#qué-puedes-hacer)
- [Tecnologías](#tecnologías)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Pruebas](#pruebas)
- [Estructura](#estructura)
- [Documentación y contribuciones](#documentación-y-contribuciones)
- [Equipo](#equipo)
- [Cómo citar](#cómo-citar)
- [Licencia](#licencia)

## Qué puedes hacer

| Perfil | Funcionalidades |
|---|---|
| Pasajero | Buscar viajes, consultar disponibilidad, reservar asientos, enviar comprobantes de pago y consultar boletos con QR. |
| Cooperativa | Administrar su perfil, flota, asientos, frecuencias y hojas de ruta; gestionar reservas, revisar comprobantes y seleccionar rutas patrocinadas dentro de su cupo. |
| Personal de operación | Vender en ventanilla y validar el QR al abordar, según los permisos de su rol. El chofer consulta sus viajes asignados y registra su operación. |
| Administración general | Gestionar cooperativas, usuarios y catálogos compartidos; registrar acuerdos y cupos de publicidad pagados fuera de la aplicación. |

Las rutas patrocinadas se identifican en la búsqueda y aparecen primero entre las coincidencias.

La integración con **Google Wallet** permitió guardar el boleto en una cuenta durante las pruebas.

Consulta el [historial de cambios](CHANGELOG.md) para conocer las novedades de la versión **1.4.0**, las [reglas de negocio](docs/business-rules.md) para el comportamiento esperado y las [specs](docs/specs/) para el alcance y las evidencias de cada cambio.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Backend | Node.js 24.x · Express 5 · JavaScript |
| Base de datos | PostgreSQL 16 · `pg` · migraciones con `node-pg-migrate` |
| Frontend | HTML · módulos JavaScript · Bootstrap 5 · Nginx |
| Seguridad | Argon2id · JWT en cookie HttpOnly · sesiones revocables · protección CSRF |
| Calidad | Jest · `node:test` · ESLint · Prettier |
| Entornos | Docker · Docker Compose v2 |

El backend es un monolito modular con arquitectura limpia: dominio, casos de uso, infraestructura e interfaces HTTP. La [guía de arquitectura](docs/architecture.md) explica las dependencias y las APIs públicas entre módulos.

## Instalación y ejecución

Necesitas **Git**, **Node.js 24.x con npm** y **Docker con Compose v2** en ejecución.

### Inicio rápido: entorno temporal

```sh
git clone https://github.com/Pato77232/ProyectoBusesUTA.git
cd ProyectoBusesUTA
npm --prefix backend ci
node frontend/scripts/dev.cjs up
node frontend/scripts/dev.cjs status
```

Abre **http://127.0.0.1:8081/**. La API está disponible desde el mismo origen en `/api/v1`; puedes consultar `/api/v1/health` para comprobar el servicio y la conexión a la base.

El lanzador genera la configuración temporal y aplica las migraciones. No necesita el archivo `.env` del proyecto ni crea cuentas de demostración. Para preparar el primer usuario, consulta [Administrador inicial](docs/administrador-inicial.md) y selecciona la base del entorno que estés utilizando.

Para detenerlo:

```sh
node frontend/scripts/dev.cjs down
```

**Los datos de este entorno son temporales y se pierden al retirarlo.** La [guía de integración frontend](frontend/GUIA-INTEGRACION.md) incluye puertos alternativos y opciones de desarrollo.

### Entorno persistente

El archivo [docker-compose.yml](docker-compose.yml) conserva la base y las fotografías en volúmenes. Prepara las variables indicadas en `.env.example` en un archivo `.env` local: `POSTGRES_PASSWORD`, `DATABASE_URL` y `JWT_SECRET` deben corresponder a tu entorno. Mantén las credenciales fuera del repositorio.

```sh
docker compose build
docker compose up -d --wait db
docker compose run --rm --no-deps backend npm run migrate
docker compose up -d backend frontend
docker compose exec backend npm run bootstrap:admin
```

El frontend se publica en **http://localhost:8080/** y el health del backend en **http://localhost:3000/api/v1/health**. Este Compose usa `NODE_ENV=production`: configura HTTPS para las sesiones autenticadas; la terminación TLS debe prepararse aparte.

```sh
docker compose logs --tail 50 backend
docker compose down
```

La parada anterior conserva los volúmenes. Las pruebas se ejecutan en una base aislada, separada de este entorno.

## Pruebas

Instala primero las dependencias con `npm --prefix backend ci`. Desde la raíz:

```sh
npm --prefix backend run lint
npm --prefix backend run format:check
npm --prefix backend run test:unit
npm --prefix frontend run lint
npm --prefix frontend test
```

Para las pruebas de integración, prepara **PostgreSQL aislado** siguiendo [Pruebas con base de datos](docs/testing-database.md) y ejecuta `npm test` desde `backend/` con esa configuración. Estas pruebas limpian tablas: nunca deben apuntar a una base con datos que quieras conservar.

Los escenarios de navegador y sus requisitos están en el [README del frontend](frontend/README.md). Los resultados de cada tarea se registran en [evidencias](docs/evidence/) y en el [estado del proyecto](docs/estado-proyecto.md).

## Estructura

```text
backend/
  src/modules/   módulos de negocio y sus cuatro capas
  src/shared/    componentes compartidos
  migrations/    cambios versionados de la base de datos
  scripts/       migraciones y herramientas de administración
  tests/         pruebas unitarias e integración
frontend/
  pages/         pantallas de la aplicación
  src/           módulos JavaScript y estilos
  assets/        imágenes, marca y bibliotecas locales
  scripts/       herramientas de desarrollo
  tests/         pruebas de interfaz y navegador
docs/
  specs/         especificaciones de los cambios
  adr/           decisiones de arquitectura
  evidence/      resultados de las verificaciones
CITATION.cff     metadatos para citar el software
```

## Documentación y contribuciones

¿Quieres trabajar en el proyecto? Empieza por [CONTRIBUTING.md](CONTRIBUTING.md): explica la preparación del entorno, las ramas, los commits y la revisión de cambios.

| Recurso | Contenido |
|---|---|
| [Reglas de negocio](docs/business-rules.md) | Comportamiento y restricciones del sistema |
| [Arquitectura](docs/architecture.md) | Capas, módulos y dependencias |
| [Convenciones](docs/conventions.md) | Nombres, errores, pruebas y commits |
| [Calidad](docs/calidad.md) | Criterios de diseño y usabilidad |
| [Estado del proyecto](docs/estado-proyecto.md) | Avances comprobados y pendientes |
| [Issues](https://github.com/Pato77232/ProyectoBusesUTA/issues) | Seguimiento de tareas y cambios |
| [CHANGELOG](CHANGELOG.md) | Historial de versiones |
| [AGENTS.md](AGENTS.md) | Reglas para trabajar con asistentes de IA |

## Equipo

**Grupo 2 de la asignatura de Manejo y Configuración del Software.**

- Shirley Amaguaña
- Edwin Caraguay
- Leslie Coello
- David Cuenca
- Pablo Toapanta

## Cómo citar

Si utilizas transViaje como referencia en un trabajo académico, cita el software con los datos de [CITATION.cff](CITATION.cff). El archivo incluye a los cinco autores, la versión 1.4.0, la fecha y el enlace del repositorio.

GitHub ofrece la opción **Cite this repository** cuando el archivo está en la rama predeterminada. Desde allí puedes copiar la referencia en APA o BibTeX. Si estudias otra versión, indica la versión o el commit que realmente consultaste.

## Licencia

Este proyecto se distribuye bajo **GPL-3.0-only**. Consulta el texto completo en [LICENSE](LICENSE).

Los recursos de terceros conservan sus licencias: [Bootstrap](frontend/assets/vendor/bootstrap-5.3.8/LICENSE) y [Plus Jakarta Sans](frontend/assets/vendor/plus-jakarta-sans/OFL.txt). La procedencia del logo está documentada en [Marca](frontend/assets/brand/README.md).

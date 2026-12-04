# FRONT-01: modo estático por defecto; Compose selecciona el proxy explícitamente.
FROM nginx:1.30.6-alpine3.24-slim@sha256:dede8895648b461178c3bc604f7eed4423efe5220b2c4d839f5eb3d34ac3f8f7

RUN rm /etc/nginx/conf.d/default.conf /usr/share/nginx/html/50x.html
COPY nginx.conf /etc/nginx/nginx.conf
COPY nginx-proxy.conf /etc/nginx/nginx-proxy.conf
COPY proxy-api.conf /etc/nginx/proxy-api.conf
COPY index.html /usr/share/nginx/html/index.html
COPY pages/buscar-viajes.html /usr/share/nginx/html/pages/buscar-viajes.html
COPY src/search /usr/share/nginx/html/src/search
COPY pages/registrar-bus.html /usr/share/nginx/html/pages/registrar-bus.html
COPY pages/login.html /usr/share/nginx/html/pages/login.html
COPY pages/recuperar-cuenta.html /usr/share/nginx/html/pages/recuperar-cuenta.html
COPY pages/restablecer.html /usr/share/nginx/html/pages/restablecer.html
COPY pages/registro.html /usr/share/nginx/html/pages/registro.html
COPY pages/cooperativas.html /usr/share/nginx/html/pages/cooperativas.html
COPY pages/administrador-cooperativa.html /usr/share/nginx/html/pages/administrador-cooperativa.html
COPY pages/oficinistas.html /usr/share/nginx/html/pages/oficinistas.html
COPY pages/choferes.html /usr/share/nginx/html/pages/choferes.html
COPY pages/operaciones-cooperativa.html /usr/share/nginx/html/pages/operaciones-cooperativa.html
COPY pages/crear-frecuencia.html /usr/share/nginx/html/pages/crear-frecuencia.html
COPY pages/frecuencias.html /usr/share/nginx/html/pages/frecuencias.html
COPY src/styles/frequency-list.css /usr/share/nginx/html/src/styles/frequency-list.css
COPY src/frequencies /usr/share/nginx/html/src/frequencies
COPY src/styles/frequency-form.css /usr/share/nginx/html/src/styles/frequency-form.css
COPY pages/comprobantes.html /usr/share/nginx/html/pages/comprobantes.html
COPY src/payments /usr/share/nginx/html/src/payments
COPY src/styles/payments.css /usr/share/nginx/html/src/styles/payments.css
COPY src/auth /usr/share/nginx/html/src/auth
COPY src/admin /usr/share/nginx/html/src/admin
COPY src/fleet /usr/share/nginx/html/src/fleet
COPY src/styles/app.css /usr/share/nginx/html/src/styles/app.css
COPY src/styles/login.css /usr/share/nginx/html/src/styles/login.css
COPY src/styles/admin.css /usr/share/nginx/html/src/styles/admin.css
COPY src/api /usr/share/nginx/html/src/api
# VALID-01: reglas y mensajes de campo compartidos por los formularios.
COPY src/forms /usr/share/nginx/html/src/forms
COPY assets /usr/share/nginx/html/assets

USER nginx
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]

# BOOK-03: pantalla y módulos consumidos; no copiar tests ni documentación.
COPY pages/reservas.html /usr/share/nginx/html/pages/reservas.html
COPY src/bookings /usr/share/nginx/html/src/bookings
COPY src/api/json-transport.js src/api/api-error.js /usr/share/nginx/html/src/api/

# ROUTE-SHEETS-WEB-01: consulta de hojas y creación explícita de borradores.
COPY pages/hojas-ruta.html /usr/share/nginx/html/pages/hojas-ruta.html
COPY pages/programar-hoja.html /usr/share/nginx/html/pages/programar-hoja.html
COPY pages/choferes-hoja.html /usr/share/nginx/html/pages/choferes-hoja.html
COPY pages/viajes-chofer.html /usr/share/nginx/html/pages/viajes-chofer.html
COPY pages/hoja-pasajeros-chofer.html /usr/share/nginx/html/pages/hoja-pasajeros-chofer.html
COPY pages/venta-a-bordo.html /usr/share/nginx/html/pages/venta-a-bordo.html
COPY pages/reporte-viaje-chofer.html /usr/share/nginx/html/pages/reporte-viaje-chofer.html
COPY src/driver /usr/share/nginx/html/src/driver
COPY src/styles/route-sheet-editor.css /usr/share/nginx/html/src/styles/route-sheet-editor.css
COPY src/route-sheets /usr/share/nginx/html/src/route-sheets
COPY src/styles/route-sheets.css /usr/share/nginx/html/src/styles/route-sheets.css

# BOLETOS-01: boletos imprimibles del cliente.
COPY pages/boletos.html /usr/share/nginx/html/pages/boletos.html
COPY src/tickets /usr/share/nginx/html/src/tickets
COPY src/counter /usr/share/nginx/html/src/counter
COPY src/styles/counter.css /usr/share/nginx/html/src/styles/counter.css
COPY pages/boleteria.html /usr/share/nginx/html/pages/boleteria.html
# CRF-000069: pantalla de abordaje; CRF-000030 T4 la usa también el chofer.
COPY pages/validar-abordaje.html /usr/share/nginx/html/pages/validar-abordaje.html
COPY src/styles/boarding.css /usr/share/nginx/html/src/styles/boarding.css
COPY src/styles/tickets.css /usr/share/nginx/html/src/styles/tickets.css

COPY pages/tipos-asiento.html /usr/share/nginx/html/pages/tipos-asiento.html
# FRONT-02: páginas existentes que la imagen no servía.
COPY pages/acreditaciones.html /usr/share/nginx/html/pages/acreditaciones.html
COPY src/styles/benefits.css /usr/share/nginx/html/src/styles/benefits.css
COPY pages/historial-reservas.html /usr/share/nginx/html/pages/historial-reservas.html
COPY pages/buses.html /usr/share/nginx/html/pages/buses.html
COPY pages/grupos-buses.html /usr/share/nginx/html/pages/grupos-buses.html
COPY pages/mi-cuenta.html /usr/share/nginx/html/pages/mi-cuenta.html
# CRF-000023: datos del cliente (perfil y facturación).
COPY pages/mi-perfil.html /usr/share/nginx/html/pages/mi-perfil.html

# CRF-000051: editor y estilos de plantillas privadas.
COPY pages/plantillas-asientos.html /usr/share/nginx/html/pages/plantillas-asientos.html
COPY src/styles/seat-layouts.css /usr/share/nginx/html/src/styles/seat-layouts.css

COPY pages/horarios-frecuencias.html /usr/share/nginx/html/pages/horarios-frecuencias.html
# CRF-000053: administración de catálogos compartidos de buses.
COPY pages/catalogos-buses.html /usr/share/nginx/html/pages/catalogos-buses.html
COPY pages/catalogo-geografico.html /usr/share/nginx/html/pages/catalogo-geografico.html
COPY pages/publicidad-rutas.html /usr/share/nginx/html/pages/publicidad-rutas.html

# CRF-000025: menú por rol compartido y perfil de cooperativa enlazado desde su panel.
COPY src/shell /usr/share/nginx/html/src/shell
COPY pages/perfil-cooperativa.html /usr/share/nginx/html/pages/perfil-cooperativa.html
# CRF-000025 (revisión del CCC): estilos que las páginas ya solicitaban y la imagen no publicaba.
COPY src/styles/cooperative-branding.css /usr/share/nginx/html/src/styles/cooperative-branding.css
COPY src/styles/place-combobox.css /usr/share/nginx/html/src/styles/place-combobox.css

# CRF-000072: estilos compartidos de usabilidad y tema institucional.
COPY src/styles/visual-system.css /usr/share/nginx/html/src/styles/visual-system.css

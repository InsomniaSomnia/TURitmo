# Supuestos

Decisiones tomadas durante la construcción. Si el equipo opina distinto, aquí está qué cambiar.

| Tema | Decisión | Por qué |
|---|---|---|
| Datos | Archivos JSON en vez de MySQL o SQLite | Pedido del equipo para el MVP. Todo pasa por `server/store.js` |
| Mapa | MapLibre + OpenFreeMap en vez de Leaflet + OSM | Vista 3D, sin clave y sin tope de uso publicado |
| Acceso | Correo y contraseña (turista) o celular y clave de 4 números (negocio) | Muchos emprendedores no usan correo. Hay límite de intentos |
| Recuperar clave | No existe | Requiere enviar SMS o correo |
| Cupos | Una reserva por hora y negocio | Evita sobreventa sin preguntar capacidad. La lancha además limita personas |
| Comparar precios | Por tipo de producto (plato, bebida, paseo…) y zona, no por categoría completa | Comparar una limonada con una cazuela daría resultados falsos |
| Pestañas de Explorar | «Para ti» abre primero, con buscador, categorías y recomendaciones; «Descubrir» es el feed vertical a pantalla completa | Decisión del equipo |
| Recomendaciones | Negocios con 2 o más reseñas de visitas reales, ordenados por distancia | La regla es ordenar solo por distancia |
| «Formal» | Es lo que declara el negocio; solo validamos el formato | No hay consulta pública automática a los registros |
| QR del lugar | Vale 24 horas | Evita que una foto del QR sirva para siempre |
| Fotos | Se reducen en el navegador; el servidor verifica el tipo real | Evita instalar un procesador de imágenes |
| WhatsApp y redes | Los negocios de ejemplo no tienen número ni redes | Serían cuentas de personas reales |
| Dólar | US$1 = $3.900, valor supuesto y rotulado «orientativo» | Evita depender de otro servicio |
| Tiempos y costos de trámites | Textos generales | Confirmar con la DIAN y la Cámara de Comercio antes de publicarlos |
| Google | Botón desactivado, «Próximamente» | Requiere credenciales del equipo |
| Idiomas | Español e inglés; los demás, «Próximamente» | Mejor dos completos que seis a medias |

# TURitmo · Cartagena, directo al barrio

App web (PWA) que conecta a turistas con emprendedores locales de Cartagena. Reto 1 del hackathon: **«Turismo con sello local»**.

| Bienvenida | Para ti | Descubrir | Cómo llegar | Ruta a pie | Mi negocio | Formalidad |
|---|---|---|---|---|---|---|
| ![](docs/capturas/1-bienvenida.jpg) | ![](docs/capturas/2-para-ti.jpg) | ![](docs/capturas/2b-descubrir.jpg) | ![](docs/capturas/3-mapa.jpg) | ![](docs/capturas/4-ruta.jpg) | ![](docs/capturas/5-mi-negocio.jpg) | ![](docs/capturas/6-formalidad.jpg) |

**Demo en línea:** pendiente de publicar.

## El problema y la respuesta

¿Cómo ayudar a prestadores turísticos, en su mayoría informales, a formalizarse, ganarse la confianza del turista y vender a precios justos?

- **Visibilidad sin papeleo:** un vendedor publica su vitrina en 7 pasos. Si no usa apps, un misionero lo registra desde su celular, con su permiso.
- **Confianza:** precio único publicado y comparado con la zona, reseñas solo con prueba de visita y calificación ciega en ambos sentidos.
- **Formalización guiada y opcional:** pasos con documentos y lugar del trámite. No cambia la posición en la app.
- **Trato justo para ambos:** el turista reporta cobros distintos; el negocio apela reseñas y reporta amenazas.

## Correrlo en local

Necesitas Node.js 20 o superior. No hay base de datos que instalar ni API keys que pedir.

```bash
npm install
npm start
# abre http://localhost:3000
```

Otros comandos: `npm test` (17 pruebas) y `npm run demo:reset` (con el servidor detenido, vuelve a los datos de ejemplo). Las variables opcionales están en `.env.example`.

## Cuentas de prueba

En **Entrar → Probar la demostración** se entra con un toque como turista, emprendedora, lanchero, misionero o administración. Las claves están en [`data/cuentas-demo.json`](data/cuentas-demo.json). Son ficticias y **públicas, incluida la de administración**: con `DEMO=0` no se crean.

## Arquitectura

```
Navegador (PWA, JavaScript sin compilar)
  ├─ client/js/paginas/*   una pantalla por función, se cargan al abrirlas
  ├─ MapLibre ──────────── teselas 3D de OpenFreeMap (sin API key)
  └─ /api (JSON)
Express 5
  ├─ server/app.js         rutas, permisos y validación
  ├─ server/reglas.js      reglas de producto sin efectos (las cubren las pruebas)
  ├─ server/store.js       guarda data/db.json de forma atómica
  └─ server/rutas-a-pie.js caminos a pie con OSRM (FOSSGIS, sin API key)
```

**Datos en JSON:** `data/*-demo.json` es la semilla y `data/db.json` guarda lo que pasa en la app. Cada escritura va a un archivo temporal que luego reemplaza al anterior, para que un corte no lo dañe. Sirve para **una sola instancia** del servidor; con más tráfico, solo hay que cambiar `store.js` por una base de datos.

**Mapas:** OpenFreeMap para el mapa, OSRM de FOSSGIS para caminar. Ninguno exige clave. FOSSGIS pide un máximo de 1 consulta por segundo, así que el servidor las pone en cola; para producción conviene un servidor OSRM propio (`OSRM_URL`).

## Reglas de producto

1. Los negocios se ordenan **solo por distancia**. Nadie paga por aparecer primero.
2. TURitmo no cobra comisión ni recibe pagos. El comprobante dice «Sin valor tributario».
3. Un solo precio por producto. Se compara con la mediana de productos parecidos en la zona (mínimo 3): hasta 20 % por encima es justo, hasta 50 % es alto y más de 50 % lo revisa una persona.
4. Solo califica quien visitó: reserva completada o QR del lugar, válido 24 horas.
5. La calificación es ciega: se publica cuando ambos califican o a los 7 días, y después de moderarla.
6. Una reseña apelada se oculta mientras se revisa.
7. Guías y agencias necesitan RNT, y lanchas DIMAR, para recibir reservas. Sin ellos tienen vitrina y consultas.
8. Nunca se muestra ubicación en vivo, solo puntos fijos.
9. De la cédula solo se guarda un código cifrado (hash). La ubicación del turista no se guarda.

## Qué es real y qué es simulado

**Real:** registro, vitrina, fotos, reservas con control de cupos, QR firmado, agenda, calificación ciega, comparación de precios, apelaciones, reportes, cola de administración, indicadores, mapa, rutas por calles, español e inglés.

**Simulado o limitado:** negocios, precios, reseñas y eventos son ficticios; las fotos son ilustrativas; RNT, DIMAR y RUT solo se validan por formato. Detalle en [`docs/SIMULADO.md`](docs/SIMULADO.md).

## Seguridad

Contraseñas con bcrypt, sesión en cookie `httpOnly`, protección CSRF por cabecera, permisos por rol y por dueño en cada ruta, límites de intentos, política de contenido estricta (CSP), archivos subidos verificados por su contenido y registro de lo que hacen misioneros y administración.

## Límites conocidos

- Con `DEMO=0` no existe todavía una forma de crear la cuenta de administración: hay que agregarla antes de un uso real.
- Sin recuperación de clave, pagos ni notificaciones con la app cerrada.
- El inglés cubre las pantallas del turista; las del negocio están en español.
- Si no hay camino a pie entre dos puntos en OpenStreetMap, se muestra la línea directa y se avisa.
- Sin conexión se abre la interfaz, pero los datos necesitan internet.
- Detrás de un proxy (Render, Railway) hay que poner `TRUST_PROXY=1` y `NODE_ENV=production`.
- En un servicio con disco temporal (como el plan gratuito de Render), los datos vuelven a la semilla al reiniciar.

## Créditos

Fotos de Wikimedia Commons con licencias libres: autor, licencia y fuente en la app (**Configuración → Créditos de imágenes**) y en [`data/creditos.json`](data/creditos.json). Mapa © OpenMapTiles, datos © colaboradores de OpenStreetMap, servido por OpenFreeMap. Rutas por OSRM/FOSSGIS. Tipografías Bricolage Grotesque y Nunito Sans (OFL).

**Equipo:** por completar.

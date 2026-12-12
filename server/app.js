import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as C from './config.js';
import * as R from './reglas.js';
import * as V from './validar.js';
import { SUBIDAS } from './store.js';
import { rutaAPie } from './rutas-a-pie.js';

const { fallar } = V;
const CLIENTE = fileURLToPath(new URL('../client', import.meta.url));
const MAPLIBRE = fileURLToPath(new URL('../node_modules/maplibre-gl/dist', import.meta.url));
const creditos = JSON.parse(fs.readFileSync(path.join(fileURLToPath(new URL('../data', import.meta.url)), 'creditos.json')));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const aleatorio = (n = 24) => crypto.randomBytes(n).toString('base64url');
const HASH_FALSO = bcrypt.hashSync('nadie', 10);

export function crearApp(almacen) {
  const { db, nuevoId } = almacen;
  const app = express();
  const enPrueba = process.env.NODE_ENV === 'test';
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

  app.use(helmet({
    contentSecurityPolicy: { directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], workerSrc: ["'self'", 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://tiles.openfreemap.org'], mediaSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'", 'https://tiles.openfreemap.org', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    } },
    strictTransportSecurity: process.env.NODE_ENV === 'production',
  }));
  app.use((req, res, next) => { res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=()'); next(); });

  // ---------- Estáticos ----------
  app.use('/vendor/maplibre', express.static(MAPLIBRE, { maxAge: '7d' }));
  app.use('/u', express.static(SUBIDAS, { maxAge: '30d', index: false }));
  app.use('/img', express.static(path.join(CLIENTE, 'img'), { maxAge: '7d' }));
  app.use(express.static(CLIENTE, { maxAge: 0 }));

  const api = express.Router();
  app.use('/api', api);
  api.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  // CSRF: las escrituras exigen una cabecera propia, que otro sitio no puede enviar sin CORS (cerrado).
  api.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.get('X-TURitmo') !== '1') fallar(403, 'Petición no permitida.');
      // Cada escritura correcta se guarda en disco antes de responder.
      const json = res.json.bind(res);
      res.json = (cuerpo) => { if (res.statusCode < 400) almacen.guardar(); return json(cuerpo); };
    }
    next();
  });
  api.use(express.json({ limit: '64kb' }));

  const limite = (max, minutos, keyGenerator) => rateLimit({
    windowMs: minutos * 60000, limit: max, standardHeaders: true, legacyHeaders: false, skip: () => enPrueba && !process.env.PROBAR_LIMITES,
    ...(keyGenerator && { keyGenerator }), message: { error: 'Hiciste muchos intentos seguidos. Espera unos minutos y vuelve a probar.' },
  });
  const porCuenta = limite(8, 15, (req) => `c:${String(req.body?.usuario ?? '').toLowerCase().slice(0, 120) || ipKeyGenerator(req.ip)}`);
  // Por IP van holgados: en una playa o un evento, muchas personas comparten la misma red.
  const porIP = limite(400, 15);
  const crearLento = limite(200, 60);

  // ---------- Sesión ----------
  api.use((req, res, next) => {
    const token = /(?:^|;\s*)tr_s=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
    const s = token && db.sesiones.find((x) => x.hash === sha(token) && x.expira > Date.now());
    req.usuario = s ? db.users.find((u) => u.id === s.user_id) || null : null;
    req.sesion = s || null;
    next();
  });
  const iniciarSesion = (res, user) => {
    const token = aleatorio(32);
    db.sesiones = db.sesiones.filter((x) => x.expira > Date.now());
    db.sesiones.push({ hash: sha(token), user_id: user.id, expira: Date.now() + 14 * R.DIA_MS });
    res.cookie('tr_s', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 14 * R.DIA_MS, path: '/' });
  };
  const conRol = (...roles) => (req, res, next) => {
    if (!req.usuario) fallar(401, 'Entra con tu cuenta para continuar.');
    if (roles.length && !roles.includes(req.usuario.rol)) fallar(403, 'Tu cuenta no tiene permiso para esto.');
    next();
  };
  const num = (v) => (/^\d{1,9}$/.test(v) ? Number(v) : -1);
  const negocioPublico = (id) => db.businesses.find((b) => b.id === num(id) && b.visible) || fallar(404, 'Este negocio no está disponible.');
  // Solo el dueño o el misionero que lo registró gestionan un negocio.
  const gestionable = (req, id) => {
    if (!req.usuario) fallar(401, 'Entra con tu cuenta para continuar.');
    const b = db.businesses.find((x) => x.id === num(id) && !x.eliminado) || fallar(404, 'No encontramos ese negocio.');
    const u = req.usuario;
    const esDueno = b.owner_id === u.id;
    const esMisionero = u.rol === 'misionero' && b.creado_por_misionero_id === u.id;
    if (!esDueno && !esMisionero) fallar(403, 'Solo puedes gestionar tus propios negocios.');
    return b;
  };
  const auditar = (req, accion, negocio) => db.audit_log.push({
    id: nuevoId('audit_log'), usuario_id: req.usuario?.id ?? null, rol: req.usuario?.rol ?? 'anonimo',
    en_nombre_de: req.usuario?.rol === 'misionero' && negocio ? negocio.owner_id : null, negocio_id: negocio?.id ?? null, accion, en: new Date().toISOString(),
  });
  const quien = (req, b) => (req.usuario.rol === 'misionero' ? `${req.usuario.nombre}, misionero, en nombre de ${b.nombre}` : b.nombre);
  const notificar = (user_id, titulo, texto, enlace) => {
    if (user_id) db.notificaciones.push({ id: nuevoId('notificaciones'), user_id, titulo, texto, enlace, leida: false, creado_en: new Date().toISOString() });
  };
  const avisarNegocio = (b, ...resto) => { notificar(b.owner_id, ...resto); notificar(b.creado_por_misionero_id, `${b.nombre}: ${resto[0]}`, resto[1], resto[2]); };

  // ---------- Tokens firmados para los QR ----------
  const firma = (cuerpo) => crypto.createHmac('sha256', db.secreto).update(cuerpo).digest('base64url');
  const firmar = (datos) => { const c = Buffer.from(JSON.stringify(datos)).toString('base64url'); return `${c}.${firma(c)}`; };
  const leerToken = (t, tipo) => {
    const [c, f] = String(t || '').split('.');
    const esperada = Buffer.from(firma(c || ''));
    const dada = Buffer.from(f || '');
    if (esperada.length !== dada.length || !crypto.timingSafeEqual(esperada, dada)) fallar(400, 'Este código QR no es válido.');
    const d = JSON.parse(Buffer.from(c, 'base64url'));
    if (d.k !== tipo) fallar(400, 'Este código QR es de otro tipo.');
    if (d.exp < Date.now()) fallar(410, 'Este código QR ya venció. Pide uno nuevo.');
    return d;
  };
  const qr = (req, ruta) => QRCode.toDataURL(`${process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`}/#${ruta}`, { margin: 1, width: 360, color: { dark: '#26231E', light: '#FFFFFF' } });

  // ---------- Vistas ----------
  const productosDe = (b) => db.products.filter((p) => p.business_id === b.id && p.activo);
  const revision = (p) => db.price_checks.find((c) => c.product_id === p.id);
  const HUMANO = ['en_revision', 'aprobado', 'confirmado_abusivo'];
  const comparablesDe = (p, b) => db.products.filter((o) => {
    if (!o.activo || o.business_id === b.id || o.tipo_producto !== p.tipo_producto || o.unidad !== p.unidad) return false;
    const ob = db.businesses.find((x) => x.id === o.business_id);
    return ob?.visible && ob.zona === b.zona && !['en_revision', 'confirmado_abusivo'].includes(revision(o)?.estado);
  }).map((o) => o.precio_cop);
  const estadoPrecio = (p, b) => {
    const c = revision(p);
    if (c && HUMANO.includes(c.estado)) return { estado: c.estado, razon: c.razon, mediana: c.mediana };
    const e = R.evaluarPrecio(p.precio_cop, comparablesDe(p, b));
    return e.estado === 'en_revision' ? { ...e, estado: 'alto' } : e; // solo cambió el entorno: no se abre un caso por eso
  };
  // Al crear o cambiar un precio se evalúa, y si supera el umbral pasa a una persona.
  const revisarPrecio = (p, b) => {
    const e = R.evaluarPrecio(p.precio_cop, comparablesDe(p, b));
    db.price_checks = db.price_checks.filter((c) => c.product_id !== p.id);
    db.price_checks.push({ id: nuevoId('price_checks'), product_id: p.id, ...e, replica_texto: '', motivo: '', revisado_por: null, revisado_en: null, creado_en: new Date().toISOString() });
    if (e.estado === 'en_revision') avisarNegocio(b, 'Revisamos un precio', `${p.nombre}: está muy por encima de otros de la zona. Puedes explicar por qué.`, '#/negocio/vitrina/2');
  };
  const vistaProducto = (p, b) => ({ id: p.id, nombre: p.nombre, descripcion: p.descripcion, precio_cop: p.precio_cop, unidad: p.unidad, tipo_producto: p.tipo_producto, foto: p.foto, precio: estadoPrecio(p, b) });
  const resumenResenas = (b) => {
    const rs = db.resenas.filter((r) => r.business_id === b.id && r.estado === 'publicada');
    return {
      total: rs.length, promedio: rs.length ? Math.round((rs.reduce((s, r) => s + r.estrellas, 0) / rs.length) * 10) / 10 : null,
      pago_justo: rs.length >= 3 ? Math.round((rs.filter((r) => r.pago_publicado).length / rs.length) * 100) : null,
    };
  };
  const tarjeta = ({ negocio: b, punto, metros }) => {
    const productos = productosDe(b).map((p) => vistaProducto(p, b));
    const principal = productos.find((p) => p.precio.estado !== 'en_revision') || productos[0] || null;
    const video = db.media.find((m) => m.business_id === b.id && m.estado === 'publicado');
    return {
      id: b.id, nombre: b.nombre, tipo_actor: b.tipo_actor, categoria: b.categoria, subtitulo: b.subtitulo, barrio: b.barrio, zona: b.zona,
      foto: principal?.foto || b.foto, video: video?.archivo || null, punto, metros: Math.round(metros), minutos: R.minutosAPie(metros),
      abierto: R.abiertoAhora(b), horario: b.horario, formalizacion: R.formalizacion(b).estado, recibe_reservas: !R.bloqueoReserva(b) && productos.length > 0,
      resenas: resumenResenas(b), producto: principal, busca_socio: b.busca_socio, es_demo: !!b.es_demo,
    };
  };
  const vistaResena = (r) => ({ id: r.id, autor: r.autor, estrellas: r.estrellas, texto: r.texto, etiquetas: r.etiquetas, pago_publicado: r.pago_publicado, origen: r.origen, creado_en: r.creado_en, es_demo: !!r.es_demo });
  const ficha = (b) => {
    const f = R.formalizacion(b);
    return {
      id: b.id, nombre: b.nombre, tipo_actor: b.tipo_actor, categoria: b.categoria, subtitulo: b.subtitulo, barrio: b.barrio, zona: b.zona, descripcion: b.descripcion,
      puntos: b.puntos, horario: b.horario, abierto: R.abiertoAhora(b), foto: b.foto, capacidad: b.capacidad, whatsapp: b.whatsapp, redes: b.redes, es_demo: !!b.es_demo,
      formalizacion: { estado: f.estado, porcentaje: f.porcentaje, hechos: f.hechos, total: f.total }, bloqueo: R.bloqueoReserva(b),
      productos: productosDe(b).map((p) => vistaProducto(p, b)), resumen: resumenResenas(b),
      videos: db.media.filter((m) => m.business_id === b.id && m.estado === 'publicado').map((m) => ({ id: m.id, archivo: m.archivo, titulo: m.titulo })),
    };
  };
  const vistaReserva = (r) => {
    const b = db.businesses.find((x) => x.id === r.business_id);
    const p = db.products.find((x) => x.id === r.product_id);
    return {
      id: r.id, codigo: r.codigo, estado: r.estado, producto: r.producto, precio_cop: r.precio_cop, unidad: r.unidad, personas: r.personas, total: totalDe(r),
      fecha: r.fecha, hora: r.hora, cliente: r.cliente, nota: r.nota, historial: r.historial, creado_en: r.creado_en, foto: p?.foto || b.foto,
      negocio: { id: b.id, nombre: b.nombre, punto: b.puntos[0], whatsapp: b.whatsapp, es_demo: !!b.es_demo },
    };
  };
  const totalDe = (r) => (r.unidad === 'grupo' ? r.precio_cop : r.precio_cop * r.personas);
  const publicar = () => { const listas = R.publicarListas(db); if (listas.length) almacen.guardar(); };
  const yo = (u) => u && ({ id: u.id, rol: u.rol, nombre: u.nombre, email: u.email, celular: u.celular, idioma: u.idioma, es_demo: !!u.es_demo,
    negocio_id: db.businesses.find((b) => b.owner_id === u.id && !b.eliminado)?.id ?? null,
    sin_leer: db.notificaciones.filter((n) => n.user_id === u.id && !n.leida).length });

  // ---------- Cuenta ----------
  api.get('/salud', (req, res) => res.json({ ok: true }));
  api.get('/catalogo', (req, res) => res.json({
    tipos: C.TIPOS_ACTOR, categorias: C.CATEGORIAS, tipos_producto: C.TIPOS_PRODUCTO, unidades: C.UNIDADES, demo: process.env.DEMO !== '0',
    barrios: Object.entries(C.BARRIOS).map(([nombre, b]) => ({ nombre, ...b, lugares: db.businesses.filter((x) => x.visible && x.barrio === nombre).length })),
  }));
  api.get('/yo', (req, res) => res.json({ usuario: yo(req.usuario) }));

  api.post('/auth/registro', porIP, async (req, res) => {
    const nombre = V.texto(req.body?.nombre, 'nombre', { min: 2, max: 60 });
    const email = V.correo(req.body.email);
    if (typeof req.body.clave !== 'string' || req.body.clave.length < 8 || Buffer.byteLength(req.body.clave) > 72) fallar(400, 'La contraseña debe tener entre 8 y 72 caracteres.', 'clave');
    if (req.body.consentimiento !== true) fallar(400, 'Acepta el tratamiento de datos para crear tu cuenta.', 'consentimiento');
    const hash_clave = await bcrypt.hash(req.body.clave, 10);
    if (db.users.some((u) => u.email === email)) fallar(409, 'Ese correo ya tiene cuenta. Inicia sesión.', 'correo');
    const u = { id: nuevoId('users'), rol: 'turista', nombre, email, celular: null, hash_clave, idioma: 'es', consentimiento: new Date().toISOString(), creado_en: new Date().toISOString() };
    db.users.push(u);
    iniciarSesion(res, u);
    res.status(201).json({ usuario: yo(u) });
  });
  api.post('/auth/login', porIP, porCuenta, async (req, res) => {
    const usuario = String(req.body?.usuario ?? '').trim().toLowerCase();
    const numero = usuario.replace(/[\s()-]/g, '');
    const u = usuario && db.users.find((x) => x.email === usuario || (x.celular && x.celular === numero));
    const bien = await bcrypt.compare(String(req.body?.clave ?? ''), u?.hash_clave || HASH_FALSO);
    if (!u || !bien) fallar(401, 'El correo o celular y la clave no coinciden.');
    iniciarSesion(res, u);
    res.json({ usuario: yo(u) });
  });
  // Acceso directo a las cuentas ficticias de la demostración. Se apaga con DEMO=0.
  api.post('/auth/demo', porIP, (req, res) => {
    if (process.env.DEMO === '0') fallar(404, 'No disponible.');
    const u = db.users.find((x) => x.es_demo && x.demo === String(req.body?.rol)) || fallar(404, 'Esa cuenta de demostración no existe.');
    iniciarSesion(res, u);
    res.json({ usuario: yo(u) });
  });
  api.post('/auth/logout', (req, res) => {
    db.sesiones = db.sesiones.filter((s) => s !== req.sesion);
    res.clearCookie('tr_s', { path: '/' });
    res.json({ ok: true });
  });
  api.delete('/cuenta', conRol('turista', 'emprendedor'), (req, res) => {
    const u = req.usuario;
    if (u.es_demo) fallar(403, 'Las cuentas de demostración no se pueden eliminar.');
    for (const b of db.businesses.filter((x) => x.owner_id === u.id)) {
      const cancelables = db.reservations.filter((r) => r.business_id === b.id && ['pendiente', 'confirmada'].includes(r.estado));
      for (const r of cancelables) cambiarEstado(r, 'cancelada', 'el negocio', 'El negocio cerró su cuenta.');
      Object.assign(b, { visible: false, eliminado: true, owner_id: null, creado_por_misionero_id: null, cedula_hash: null, whatsapp: null, redes: {}, busca_socio: '' });
    }
    for (const r of db.reservations.filter((x) => x.tourist_id === u.id)) {
      if (['pendiente', 'confirmada'].includes(r.estado)) cambiarEstado(r, 'cancelada', 'el cliente');
      Object.assign(r, { tourist_id: null, cliente: 'Cuenta eliminada', celular: '', nota: '' });
    }
    db.resenas.filter((r) => r.autor_id === u.id).forEach((r) => { r.autor_id = null; r.autor = 'Visitante'; });
    db.notificaciones = db.notificaciones.filter((n) => n.user_id !== u.id);
    db.sesiones = db.sesiones.filter((s) => s.user_id !== u.id);
    db.users = db.users.filter((x) => x !== u);
    auditar({ usuario: null }, 'eliminar_cuenta', null);
    res.clearCookie('tr_s', { path: '/' });
    res.json({ ok: true });
  });

  // ---------- Feed y ficha ----------
  const origenDe = (q) => {
    const lat = Number(q.lat), lng = Number(q.lng);
    if (q.lat && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    return C.BARRIOS[q.barrio] || C.BARRIOS['Playa Azul'];
  };
  const normal = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // POST para que la ubicación del turista viaje en el cuerpo y no quede en direcciones ni registros.
  api.post('/feed', (req, res) => {
    const q = req.body || {};
    const busca = normal(String(q.q || '').slice(0, 60)).split(/\s+/).filter(Boolean);
    const visibles = db.businesses.filter((b) => b.visible && productosDe(b).length);
    // Una sola tarjeta por negocio: cumple de sobra el tope de una cada diez.
    let items = R.ordenarPorCercania(visibles, origenDe(q)).map(tarjeta);
    if (q.categoria) items = items.filter((t) => t.categoria === q.categoria);
    if (busca.length) items = items.filter((t) => {
      const b = db.businesses.find((x) => x.id === t.id);
      const todo = normal([b.nombre, b.subtitulo, b.barrio, b.descripcion, C.CATEGORIAS[b.categoria], ...productosDe(b).map((p) => p.nombre)].join(' '));
      return busca.every((x) => todo.includes(x));
    });
    if (q.max_min > 0) items = items.filter((t) => t.minutos <= q.max_min);
    if (q.precio_min > 0) items = items.filter((t) => t.producto.precio_cop >= q.precio_min);
    if (q.precio_max > 0) items = items.filter((t) => t.producto.precio_cop <= q.precio_max);
    if (q.abierto) items = items.filter((t) => t.abierto);
    if (q.reservas) items = items.filter((t) => t.recibe_reservas);
    if (q.formal) items = items.filter((t) => t.formalizacion === 'formal');
    const desde = Math.max(0, Number(q.cursor) || 0);
    const limiteN = Math.min(60, Math.max(1, Number(q.limite) || 10));
    res.json({ total: items.length, items: items.slice(desde, desde + limiteN), cursor: desde + limiteN < items.length ? desde + limiteN : null });
  });
  api.get('/negocios/:id', (req, res) => { publicar(); res.json(ficha(negocioPublico(req.params.id))); });
  api.get('/negocios/:id/resenas', (req, res) => {
    const b = negocioPublico(req.params.id);
    res.json(db.resenas.filter((r) => r.business_id === b.id && r.estado === 'publicada').sort((x, y) => y.creado_en.localeCompare(x.creado_en)).map(vistaResena));
  });
  api.get('/negocios/:id/disponibilidad', (req, res) => {
    const b = negocioPublico(req.params.id);
    const desde = R.ahoraLocal().fecha;
    const dias = Array.from({ length: 60 }, (_, i) => R.sumarDias(desde, i));
    res.json(dias.map((fecha) => ({ fecha, franjas: R.franjas(b, fecha, db.reservations) })));
  });

  // ---------- Registro y gestión del negocio ----------
  const datosProducto = (p, previo = {}) => {
    const tipo = V.uno(p?.tipo_producto ?? previo.tipo_producto, 'tipo de producto', Object.keys(C.TIPOS_PRODUCTO));
    return {
      nombre: V.texto(p.nombre ?? previo.nombre, 'nombre del producto', { min: 2, max: 60 }),
      descripcion: V.opcional(p.descripcion ?? previo.descripcion, 'descripción', 160),
      precio_cop: V.entero(p.precio_cop ?? previo.precio_cop, 'Precio', 500, 20000000),
      unidad: V.uno(p.unidad ?? previo.unidad, 'unidad', Object.keys(C.UNIDADES)), tipo_producto: tipo,
    };
  };
  const crearProducto = (b, datos) => {
    const p = { id: nuevoId('products'), business_id: b.id, ...datos, foto: null, activo: true, creado_en: new Date().toISOString() };
    db.products.push(p);
    revisarPrecio(p, b);
    return p;
  };
  const numeroPaso = (paso, v) => {
    const s = V.texto(String(v ?? ''), paso.pide, { min: 3, max: 20 });
    if (paso.id === 'dimar' ? !/^[A-Za-z0-9-]{4,20}$/.test(s) : !/^\d{3,10}$/.test(s)) fallar(400, paso.id === 'dimar' ? 'Usa solo letras, números y guiones.' : 'Escribe solo números, de 3 a 10.', 'numero');
    return s.toUpperCase();
  };
  api.post('/negocios', crearLento, async (req, res) => {
    const c = req.body || {};
    const misionero = req.usuario?.rol === 'misionero' ? req.usuario : null;
    if (req.usuario && !misionero) fallar(403, 'Cierra tu sesión para registrar un negocio nuevo.');
    if (c.consentimiento !== true) fallar(400, 'Necesitamos tu autorización para guardar los datos.', 'consentimiento');
    const tipo_actor = V.uno(c.tipo_actor, 'tipo de negocio', Object.keys(C.TIPOS_ACTOR));
    const nombre = V.texto(c.nombre, 'tu nombre', { min: 3, max: 60 });
    const negocio = V.texto(c.negocio, 'nombre del negocio', { min: 2, max: 60 });
    const cedula = V.cedula(c.cedula);
    const celular = V.celular(c.celular);
    if (!/^\d{4}$/.test(c.pin)) fallar(400, 'La clave tiene 4 números.', 'pin');
    if (/^(\d)\1{3}$/.test(c.pin) || ['1234', '4321'].includes(c.pin)) fallar(400, 'Esa clave es muy fácil de adivinar. Escoge otra.', 'pin');
    const barrio = V.uno(c.barrio, 'barrio', Object.keys(C.BARRIOS));
    const puntos = V.lista(c.puntos, 'lugares', 3).map(V.punto);
    if (!puntos.length) fallar(400, 'Marca dónde atiendes.', 'punto');
    const categoria = C.TIPOS_ACTOR[tipo_actor].categoria === 'otros' ? V.uno(c.categoria || 'otros', 'categoría', ['comida', 'recuerdos', 'otros']) : C.TIPOS_ACTOR[tipo_actor].categoria;
    const horario = V.horario(c.horario || { abre: '09:00', cierra: '18:00', cerrado: [] });
    const productos = V.lista(c.productos, 'productos', 30).map((p) => datosProducto(p));
    if (!productos.length) fallar(400, 'Agrega al menos un producto con su precio.', 'productos');
    const capacidad = tipo_actor === 'embarcacion' ? V.entero(c.capacidad, 'Capacidad', 1, 60) : null;
    const numeros = {}, pasos = {};
    for (const paso of C.pasosDe(tipo_actor).filter((x) => x.campo)) if (c.numeros?.[paso.id]) { numeros[paso.campo] = numeroPaso(paso, c.numeros[paso.id]); pasos[paso.id] = 'hecho'; }
    const hash_clave = await bcrypt.hash(c.pin, 10);
    // De la cédula solo queda un hash con sal: nunca se guarda ni se registra el número.
    const sal = aleatorio(12);
    const cedula_hash = `${sal}.${crypto.scryptSync(cedula, sal + db.secreto, 32).toString('base64url')}`;
    if (db.users.some((u) => u.celular === celular)) fallar(409, 'Ese celular ya tiene cuenta. Entra con tu clave.', 'celular');
    const ahora = new Date().toISOString();
    const u = { id: nuevoId('users'), rol: 'emprendedor', nombre, email: null, celular, hash_clave, idioma: 'es', creado_en: ahora };
    db.users.push(u);
    const b = {
      id: nuevoId('businesses'), owner_id: u.id, creado_por_misionero_id: misionero?.id ?? null, nombre: negocio, tipo_actor, categoria,
      subtitulo: V.opcional(c.subtitulo, 'qué ofreces', 40) || C.TIPOS_ACTOR[tipo_actor].nombre, barrio, zona: C.BARRIOS[barrio].zona, puntos,
      descripcion: V.opcional(c.descripcion, 'descripción', 240), horario, dias_bloqueados: [], rnt_numero: null, dimar_numero: null, tarjeta_prof_numero: null,
      ...numeros, pasos, capacidad, whatsapp: celular, redes: {}, busca_socio: '', foto: null, cedula_hash,
      consentimiento: { fecha: ahora, misionero_id: misionero?.id ?? null }, visible: true, creado_en: ahora,
    };
    db.businesses.push(b);
    const creados = productos.map((p) => crearProducto(b, p));
    auditar(req, 'registrar_negocio', b);
    if (!misionero) iniciarSesion(res, u);
    res.status(201).json({ negocio_id: b.id, productos: creados.map((p) => p.id), usuario: yo(misionero || u) });
  });
  api.get('/misionero/negocios', conRol('misionero'), (req, res) => res.json(db.businesses
    .filter((b) => b.creado_por_misionero_id === req.usuario.id && !b.eliminado)
    .map((b) => ({ id: b.id, nombre: b.nombre, dueno: db.users.find((u) => u.id === b.owner_id)?.nombre, barrio: b.barrio, formalizacion: R.formalizacion(b).porcentaje,
      por_confirmar: db.reservations.filter((r) => r.business_id === b.id && r.estado === 'pendiente').length }))));

  api.get('/negocios/:id/gestion', (req, res) => {
    const b = gestionable(req, req.params.id);
    publicar();
    const mias = db.resenas.filter((r) => r.business_id === b.id);
    const misionero = db.users.find((u) => u.id === b.creado_por_misionero_id);
    const semana = new Date(Date.now() - 7 * R.DIA_MS).toISOString();
    res.json({
      ...ficha(b), dueno: db.users.find((u) => u.id === b.owner_id)?.nombre, pasos: R.formalizacion(b).pasos, dias_bloqueados: b.dias_bloqueados, busca_socio: b.busca_socio,
      misionero: misionero ? { nombre: misionero.nombre } : null,
      productos: productosDe(b).map((p) => ({ ...vistaProducto(p, b), replica: revision(p)?.replica_texto || '', motivo: revision(p)?.motivo || '' })),
      media: db.media.filter((m) => m.business_id === b.id).map(({ id, archivo, titulo, estado }) => ({ id, archivo, titulo, estado })),
      vitrina: Math.round([b.foto, b.descripcion, productosDe(b).length, Object.keys(b.redes).length || db.media.some((m) => m.business_id === b.id)].filter(Boolean).length * 25),
      semana: { reservas: db.reservations.filter((r) => r.business_id === b.id && r.creado_en > semana).length, resenas: mias.filter((r) => r.creado_en > semana && r.estado === 'publicada').length },
      resenas: mias.filter((r) => ['publicada', 'en_apelacion'].includes(r.estado)).sort((x, y) => y.creado_en.localeCompare(x.creado_en))
        .map((r) => ({ ...vistaResena(r), estado: r.estado, apelacion: db.apelaciones.find((a) => a.resena_id === r.id)?.id ?? null })),
      casos: [...db.apelaciones.filter((a) => a.business_id === b.id).map((a) => ({ tipo: 'apelacion', ...a })), ...db.reportes.filter((r) => r.business_id === b.id && r.tipo === 'amenaza').map((r) => ({ ...r }))]
        .map(({ id, tipo, motivo, texto, estado, resolucion, creado_en, resuelto_en }) => ({ id, tipo, motivo, texto, estado, resolucion, creado_en, resuelto_en })),
    });
  });
  const fotoValida = (b, v) => {
    if (v === null) return null;
    if (!/^u\/[a-f0-9]{32}\.(webp|jpg)$/.test(v) || !fs.existsSync(path.join(SUBIDAS, v.slice(2)))) fallar(400, 'Esa foto no es válida.', 'foto');
    return v;
  };
  api.patch('/negocios/:id', (req, res) => {
    const b = gestionable(req, req.params.id);
    const c = req.body || {}, n = {};
    if ('nombre' in c) n.nombre = V.texto(c.nombre, 'nombre del negocio', { min: 2, max: 60 });
    if ('subtitulo' in c) n.subtitulo = V.texto(c.subtitulo, 'qué ofreces', { max: 40 });
    if ('descripcion' in c) n.descripcion = V.opcional(c.descripcion, 'descripción', 240);
    if ('horario' in c) n.horario = V.horario(c.horario);
    if ('busca_socio' in c) n.busca_socio = V.opcional(c.busca_socio, 'qué socio buscas', 80);
    if ('foto' in c) n.foto = fotoValida(b, c.foto);
    if ('puntos' in c) { n.puntos = V.lista(c.puntos, 'lugares', 3).map(V.punto); if (!n.puntos.length) fallar(400, 'Deja al menos un lugar.', 'punto'); }
    if ('redes' in c) {
      n.redes = {};
      for (const red of ['instagram', 'tiktok']) {
        const v = V.opcional(c.redes?.[red], red, 40).replace(/^@/, '');
        if (v && !/^[\w.]+$/.test(v)) fallar(400, `Escribe solo el usuario de ${red}, sin enlace.`, red);
        if (v) n.redes[red] = v;
      }
    }
    if ('dia' in c) {
      const dia = V.fecha(c.dia);
      if (!b.dias_bloqueados.includes(dia) && db.reservations.some((r) => r.business_id === b.id && r.fecha === dia && ['pendiente', 'confirmada'].includes(r.estado))) fallar(409, 'Ese día tienes reservas activas. Respóndelas antes de cerrarlo.');
      n.dias_bloqueados = b.dias_bloqueados.includes(dia) ? b.dias_bloqueados.filter((d) => d !== dia) : [...b.dias_bloqueados, dia].slice(-120);
    }
    Object.assign(b, n);
    auditar(req, `editar_negocio:${Object.keys(n).join(',')}`, b);
    res.json({ ok: true });
  });
  api.post('/negocios/:id/productos', (req, res) => {
    const b = gestionable(req, req.params.id);
    if (productosDe(b).length >= 60) fallar(400, 'Llegaste al máximo de 60 productos.');
    const p = crearProducto(b, datosProducto(req.body || {}));
    auditar(req, 'crear_producto', b);
    res.status(201).json(vistaProducto(p, b));
  });
  const productoGestionable = (req) => {
    const p = db.products.find((x) => x.id === num(req.params.id) && x.activo) || fallar(404, 'No encontramos ese producto.');
    return [p, gestionable(req, String(p.business_id))];
  };
  api.patch('/productos/:id', (req, res) => {
    const [p, b] = productoGestionable(req);
    const c = req.body || {};
    if ('replica' in c) {
      const rev = revision(p);
      if (rev?.estado !== 'en_revision') fallar(409, 'Este precio ya no está en revisión.');
      rev.replica_texto = V.texto(c.replica, 'tu explicación', { min: 5, max: 300 });
    } else {
      const n = datosProducto(c, p);
      if ('foto' in c) n.foto = fotoValida(b, c.foto);
      const cambia = n.precio_cop !== p.precio_cop || n.tipo_producto !== p.tipo_producto || n.unidad !== p.unidad;
      Object.assign(p, n);
      if (cambia) revisarPrecio(p, b);
    }
    auditar(req, 'editar_producto', b);
    res.json(vistaProducto(p, b));
  });
  api.delete('/productos/:id', (req, res) => {
    const [p, b] = productoGestionable(req);
    if (productosDe(b).length === 1) fallar(409, 'Deja al menos un producto publicado. Puedes editarlo.');
    p.activo = false;
    db.price_checks = db.price_checks.filter((c) => c.product_id !== p.id);
    auditar(req, 'eliminar_producto', b);
    res.json({ ok: true });
  });

  // Fotos (el navegador ya las reduce y les quita la ubicación) y videos cortos. Se verifica el contenido, no el nombre.
  const tipoReal = (x) => {
    if (x.length < 16) return null;
    if (x.toString('latin1', 0, 4) === 'RIFF' && x.toString('latin1', 8, 12) === 'WEBP') return 'webp';
    if (x[0] === 0xff && x[1] === 0xd8 && x[2] === 0xff) return 'jpg';
    if (x.toString('latin1', 4, 8) === 'ftyp') return 'mp4';
    if (x.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
    return null;
  };
  api.post('/negocios/:id/subidas', crearLento, (req, res, next) => { req.negocio = gestionable(req, req.params.id); next(); },
    express.raw({ type: ['image/*', 'video/*'], limit: '15mb' }), (req, res) => {
      const b = req.negocio;
      const ext = Buffer.isBuffer(req.body) ? tipoReal(req.body) : null;
      if (!ext) fallar(400, 'Sube una foto o un video corto (MP4 o WebM).');
      const video = ['mp4', 'webm'].includes(ext);
      if (!video && req.body.length > 2e6) fallar(413, 'La foto pesa demasiado.');
      if (video && db.media.filter((m) => m.business_id === b.id).length >= 6) fallar(400, 'Puedes tener hasta 6 videos.');
      fs.mkdirSync(SUBIDAS, { recursive: true });
      const archivo = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(SUBIDAS, archivo), req.body);
      if (video) db.media.push({ id: nuevoId('media'), business_id: b.id, archivo: `u/${archivo}`, titulo: V.opcional(req.query.titulo, 'título', 40), estado: 'en_moderacion', creado_en: new Date().toISOString() });
      auditar(req, video ? 'subir_video' : 'subir_foto', b);
      res.status(201).json({ archivo: `u/${archivo}` });
    });

  // ---------- Formalización y aliados ----------
  api.patch('/negocios/:id/formalizacion/:paso', (req, res) => {
    const b = gestionable(req, req.params.id);
    const paso = C.pasosDe(b.tipo_actor).find((p) => p.id === req.params.paso && p.id !== 'app') || fallar(404, 'Ese paso no aplica a tu negocio.');
    const estado = V.uno(req.body?.estado, 'estado', ['pendiente', 'en_tramite', 'hecho']);
    if (paso.campo) b[paso.campo] = estado === 'hecho' ? numeroPaso(paso, req.body.numero) : null;
    b.pasos[paso.id] = estado;
    auditar(req, `formalizacion:${paso.id}:${estado}`, b);
    res.json({ formalizacion: R.formalizacion(b), bloqueo: R.bloqueoReserva(b) });
  });
  api.get('/negocios/:id/aliados', (req, res) => {
    const b = gestionable(req, req.params.id);
    res.json(R.ordenarPorCercania(db.businesses.filter((x) => x.visible && x.id !== b.id), b.puntos[0])
      .map(({ negocio: x, metros }) => ({ id: x.id, nombre: x.nombre, subtitulo: x.subtitulo, categoria: x.categoria, barrio: x.barrio, busca_socio: x.busca_socio, whatsapp: x.whatsapp, es_demo: !!x.es_demo, minutos: R.minutosAPie(metros) })));
  });

  // ---------- Reservas ----------
  const cambiarEstado = (r, estado, por, motivo = '') => { r.estado = estado; r.historial.push({ estado, en: new Date().toISOString(), por, motivo }); };
  const buscarReserva = (id) => db.reservations.find((r) => r.id === num(id)) || fallar(404, 'No encontramos esa reserva.');
  const mismo = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
  // El turista accede con su cuenta o con el enlace único de la reserva.
  const deTurista = (req, r) => mismo(req.get('X-Reserva'), r.token) || (r.tourist_id && r.tourist_id === req.usuario?.id);

  api.post('/reservas', crearLento, (req, res) => {
    const c = req.body || {};
    const p = db.products.find((x) => x.id === c.product_id && x.activo) || fallar(404, 'Ese producto ya no está disponible.');
    const b = negocioPublico(String(p.business_id));
    const bloqueo = R.bloqueoReserva(b);
    if (bloqueo) fallar(409, `Reservas aún no disponibles. ${bloqueo.mensaje}`, 'bloqueo');
    const cliente = V.texto(c.nombre, 'tu nombre', { min: 2, max: 60 });
    const celular = V.celular(c.celular);
    if (c.consentimiento !== true) fallar(400, 'Autoriza el uso de tu nombre y celular para esta reserva.', 'consentimiento');
    const nota = V.opcional(c.nota, 'nota', 200);
    const personas = V.entero(c.personas, 'Personas', 1, b.capacidad || 20);
    const fecha = V.fecha(c.fecha);
    if (fecha > R.sumarDias(R.ahoraLocal().fecha, 60)) fallar(400, 'Puedes reservar hasta con 60 días de anticipación.', 'fecha');
    const franja = R.franjas(b, fecha, db.reservations).find((f) => f.hora === c.hora) || fallar(400, 'El negocio no atiende a esa hora. Elige otra.', 'hora');
    if (!franja.libre) fallar(409, 'Alguien acaba de tomar esa hora. Elige otra.', 'hora');
    const id = nuevoId('reservations');
    const ahora = new Date().toISOString();
    const r = { id, business_id: b.id, product_id: p.id, producto: p.nombre, precio_cop: p.precio_cop, unidad: p.unidad, tourist_id: req.usuario?.rol === 'turista' ? req.usuario.id : null,
      cliente, celular, nota, fecha, hora: c.hora, personas, estado: 'pendiente', codigo: `TR-${4780 + id}`, token: aleatorio(), creado_en: ahora, historial: [{ estado: 'pendiente', en: ahora, por: cliente }] };
    db.reservations.push(r);
    avisarNegocio(b, `${cliente} quiere reservar`, `${p.nombre} · ${fecha} · ${c.hora} · ${personas} ${personas === 1 ? 'persona' : 'personas'}`, '#/negocio/reservas');
    res.status(201).json({ id, token: r.token, codigo: r.codigo });
  });
  api.get('/reservas/:id', async (req, res) => {
    const r = buscarReserva(req.params.id);
    if (!deTurista(req, r)) fallar(404, 'No encontramos esa reserva en este celular.');
    const salida = { ...vistaReserva(r), ya_califico: db.resenas.some((x) => x.reserva_id === r.id), enlace: `#/reserva/${r.id}?t=${r.token}` };
    if (['pendiente', 'confirmada'].includes(r.estado)) {
      salida.qr = await qr(req, `/verificar?t=${firmar({ k: 'reserva', r: r.id, exp: Date.parse(`${r.fecha}T23:59:59-05:00`) + R.DIA_MS })}`);
    }
    res.json(salida);
  });
  // Reservas guardadas en este celular (por su enlace único) y las de la cuenta.
  api.post('/mis-reservas', (req, res) => {
    const tokens = new Set(V.lista(req.body?.tokens ?? [], 'reservas', 50).map(String));
    res.json(db.reservations.filter((r) => tokens.has(r.token) || (req.usuario && r.tourist_id === req.usuario.id))
      .sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map((r) => ({ ...vistaReserva(r), ya_califico: db.resenas.some((x) => x.reserva_id === r.id) })));
  });
  api.get('/negocios/:id/reservas', (req, res) => {
    const b = gestionable(req, req.params.id);
    res.json(db.reservations.filter((r) => r.business_id === b.id).sort((x, y) => (x.fecha + x.hora).localeCompare(y.fecha + y.hora)).map((r) => {
      // Las calificaciones al cliente solo las ven los negocios.
      const previas = db.calificaciones_cliente.filter((c) => { const o = db.reservations.find((x) => x.id === c.reserva_id); return o && o.id !== r.id && ((r.tourist_id && o.tourist_id === r.tourist_id) || (r.celular && o.celular === r.celular)); });
      return { ...vistaReserva(r), celular: ['pendiente', 'confirmada'].includes(r.estado) ? r.celular : '', ya_calificaste: db.calificaciones_cliente.some((c) => c.reserva_id === r.id),
        cliente_promedio: previas.length ? previas.reduce((s, c) => s + c.estrellas, 0) / previas.length : null };
    }));
  });
  const completar = (req, r, b, por) => {
    if (r.estado !== 'confirmada') fallar(409, r.estado === 'completada' ? 'Esta visita ya está completada.' : 'Primero confirma la reserva.');
    cambiarEstado(r, 'completada', por);
    db.visit_proofs.push({ id: nuevoId('visit_proofs'), business_id: b.id, tourist_id: r.tourist_id, reserva_id: r.id, origen: 'reserva', expira_en: null, creado_en: new Date().toISOString() });
    notificar(r.tourist_id, 'Califica tu visita', `${b.nombre}: cuéntanos cómo te fue. Tu calificación es ciega.`, `#/reserva/${r.id}`);
  };
  api.patch('/reservas/:id', (req, res) => {
    const r = buscarReserva(req.params.id);
    const estado = V.uno(req.body?.estado, 'estado', ['confirmada', 'cancelada', 'completada']);
    const b = db.businesses.find((x) => x.id === r.business_id);
    const motivo = V.opcional(req.body.motivo, 'motivo', 160);
    if (deTurista(req, r)) {
      if (estado !== 'cancelada') fallar(403, 'Solo el negocio puede hacer ese cambio.');
      if (!['pendiente', 'confirmada'].includes(r.estado)) fallar(409, 'Esta reserva ya no se puede cancelar.');
      cambiarEstado(r, 'cancelada', r.cliente, motivo);
      avisarNegocio(b, 'Cancelaron una reserva', `${r.cliente} · ${r.producto} · ${r.fecha} ${r.hora}`, '#/negocio/reservas');
      return res.json({ estado: r.estado });
    }
    gestionable(req, String(r.business_id));
    if (estado === 'completada') {
      const { fecha, hora } = R.ahoraLocal();
      if (`${r.fecha}${r.hora}` > `${fecha}${hora}`) fallar(409, 'Aún no es la hora de la visita. Si el cliente ya llegó, escanea su QR.');
      completar(req, r, b, quien(req, b));
    } else {
      const permitidos = estado === 'confirmada' ? ['pendiente'] : ['pendiente', 'confirmada'];
      if (!permitidos.includes(r.estado)) fallar(409, 'Esta reserva ya cambió de estado. Actualiza la pantalla.');
      cambiarEstado(r, estado, quien(req, b), motivo);
      notificar(r.tourist_id, estado === 'confirmada' ? 'Tu reserva está confirmada' : 'Tu reserva no fue aceptada', `${b.nombre} · ${r.producto} · ${r.fecha} ${r.hora}`, `#/reserva/${r.id}`);
    }
    auditar(req, `reserva:${r.id}:${estado}`, b);
    res.json({ estado: r.estado });
  });

  // ---------- Prueba de visita ----------
  // El negocio escanea el QR del comprobante: la visita queda completada.
  api.post('/visitas/reserva', (req, res) => {
    const r = buscarReserva(String(leerToken(req.body?.token, 'reserva').r));
    const b = gestionable(req, String(r.business_id));
    completar(req, r, b, `${quien(req, b)}, con el QR`);
    auditar(req, `reserva:${r.id}:completada_qr`, b);
    res.json(vistaReserva(r));
  });
  // QR que el negocio muestra en el lugar. Dura 24 horas para que no sirva una foto vieja.
  api.get('/negocios/:id/qr', async (req, res) => {
    const b = gestionable(req, req.params.id);
    const token = firmar({ k: 'negocio', b: b.id, exp: Date.now() + C.HORAS_VISITA_QR * 3600000 });
    res.json({ qr: await qr(req, `/visita?t=${token}`), token });
  });
  api.post('/visitas/qr', crearLento, (req, res) => {
    const b = negocioPublico(String(leerToken(req.body?.token, 'negocio').b));
    const v = { id: nuevoId('visit_proofs'), business_id: b.id, tourist_id: req.usuario?.id ?? null, origen: 'qr', token: aleatorio(), expira_en: Date.now() + C.HORAS_VISITA_QR * 3600000, usada: false, creado_en: new Date().toISOString() };
    db.visit_proofs.push(v);
    res.status(201).json({ visita: v.token, negocio: { id: b.id, nombre: b.nombre } });
  });

  // ---------- Calificaciones ----------
  api.post('/resenas', crearLento, (req, res) => {
    const c = req.body || {};
    const estrellas = V.entero(c.estrellas, 'Estrellas', 1, 5);
    if (typeof c.pago_publicado !== 'boolean') fallar(400, 'Cuéntanos si pagaste el precio publicado.', 'pago_publicado');
    const texto = V.opcional(c.texto, 'reseña', 400);
    const etiquetas = V.lista(c.etiquetas ?? [], 'etiquetas', 6).map((e) => V.texto(e, 'etiqueta', { max: 30 }));
    let b, reserva_id = null, visita = null, autor;
    if (c.reserva_id) {
      const r = buscarReserva(String(c.reserva_id));
      if (!deTurista(req, r)) fallar(403, 'Solo puede calificar quien hizo la reserva.');
      if (r.estado !== 'completada') fallar(409, 'Podrás calificar cuando la visita esté completada.');
      if (db.resenas.some((x) => x.reserva_id === r.id)) fallar(409, 'Ya calificaste esta visita.');
      b = db.businesses.find((x) => x.id === r.business_id); reserva_id = r.id; autor = r.cliente.split(/\s+/)[0];
    } else {
      visita = db.visit_proofs.find((v) => v.origen === 'qr' && mismo(c.visita, v.token)) || fallar(403, 'Para calificar necesitas una reserva completada o escanear el QR del negocio.');
      if (visita.usada) fallar(409, 'Ya calificaste esta visita.');
      if (visita.expira_en < Date.now()) fallar(410, 'Pasaron más de 24 horas desde que escaneaste el QR.');
      b = negocioPublico(String(visita.business_id)); autor = V.texto(c.nombre || req.usuario?.nombre, 'tu nombre', { min: 2, max: 30 }).split(/\s+/)[0];
      if (b.owner_id && b.owner_id === req.usuario?.id) fallar(403, 'No puedes calificar tu propio negocio.');
      visita.usada = true;
    }
    const r = { id: nuevoId('resenas'), business_id: b.id, reserva_id, visita_id: visita?.id ?? null, autor_id: req.usuario?.id ?? null, autor, estrellas, pago_publicado: c.pago_publicado,
      etiquetas, texto, origen: visita ? 'qr' : 'reserva', estado: 'en_moderacion', visible_en: R.vencimientoCiega(), creado_en: new Date().toISOString() };
    db.resenas.push(r);
    // Al negocio solo se le avisa que hay calificación, nunca cuál: sigue siendo ciega.
    if (reserva_id) avisarNegocio(b, 'Un cliente te calificó', 'Califícalo tú también para que ambas se publiquen.', '#/negocio/reservas');
    res.status(201).json({ id: r.id, visible_en: r.visible_en });
  });
  api.post('/calificaciones-cliente', (req, res) => {
    const r = buscarReserva(String(req.body?.reserva_id));
    const b = gestionable(req, String(r.business_id));
    if (r.estado !== 'completada') fallar(409, 'Podrás calificar cuando la visita esté completada.');
    if (db.calificaciones_cliente.some((c) => c.reserva_id === r.id)) fallar(409, 'Ya calificaste a este cliente.');
    const estrellas = V.entero(req.body.estrellas, 'Estrellas', 1, 5);
    const etiquetas = V.lista(req.body.etiquetas ?? [], 'etiquetas', 6).map((e) => V.texto(e, 'etiqueta', { max: 30 }));
    db.calificaciones_cliente.push({ id: nuevoId('calificaciones_cliente'), reserva_id: r.id, business_id: b.id, estrellas, etiquetas, creado_en: new Date().toISOString() });
    auditar(req, `calificar_cliente:${r.id}`, b);
    publicar();
    res.status(201).json({ ok: true });
  });

  // ---------- Apelaciones y reportes ----------
  api.post('/apelaciones', crearLento, (req, res) => {
    const r = db.resenas.find((x) => x.id === req.body?.resena_id) || fallar(404, 'No encontramos esa reseña.');
    const b = gestionable(req, String(r.business_id));
    if (db.apelaciones.some((a) => a.resena_id === r.id)) fallar(409, 'Esta reseña ya tuvo una apelación.');
    if (r.estado !== 'publicada') fallar(409, 'Solo puedes apelar una reseña publicada.');
    const a = { id: nuevoId('apelaciones'), resena_id: r.id, business_id: b.id, motivo: V.texto(req.body.motivo, 'motivo', { max: 60 }), texto: V.texto(req.body.texto, 'tu explicación', { min: 5, max: 500 }),
      estado: 'en_revision', resolucion: '', resuelto_por: null, creado_en: new Date().toISOString() };
    db.apelaciones.push(a);
    r.estado = 'en_apelacion'; // deja de verse en público mientras se revisa
    auditar(req, `apelar_resena:${r.id}`, b);
    res.status(201).json({ id: a.id });
  });
  api.post('/reportes', limite(60, 60), (req, res) => {
    const c = req.body || {};
    const tipo = V.uno(c.tipo, 'tipo', ['cobro', 'amenaza']);
    const base = { id: 0, tipo, estado: 'en_revision', resolucion: '', resuelto_por: null, texto: V.opcional(c.texto, 'comentario', 500), creado_en: new Date().toISOString() };
    if (tipo === 'cobro') {
      const p = db.products.find((x) => x.id === c.product_id) || fallar(404, 'No encontramos ese producto.');
      base.precio_cobrado = V.entero(c.precio_cobrado, 'Valor cobrado', 500, 50000000);
      if (base.precio_cobrado === p.precio_cop) fallar(400, 'Ese es el mismo precio publicado. Revisa el valor.', 'precio_cobrado');
      Object.assign(base, { business_id: p.business_id, product_id: p.id, producto: p.nombre, precio_publicado: p.precio_cop, fecha: V.fecha(c.fecha), autor_id: req.usuario?.id ?? null });
    } else {
      const b = gestionable(req, String(c.business_id));
      Object.assign(base, { business_id: b.id, motivo: V.texto(c.motivo, 'qué pasó', { max: 60 }) });
      if (!base.texto) fallar(400, 'Cuéntanos qué pasó.', 'texto');
      auditar(req, 'reportar_amenaza', b);
    }
    base.id = nuevoId('reportes');
    db.reportes.push(base);
    res.status(201).json({ id: base.id });
  });

  // ---------- Administración ----------
  const admin = conRol('admin');
  const nombreDe = (id) => db.businesses.find((b) => b.id === id)?.nombre || 'Negocio eliminado';
  api.get('/admin/cola', admin, (req, res) => {
    publicar();
    const casos = [
      ...db.reportes.filter((r) => r.estado === 'en_revision').map((r) => ({ tipo: r.tipo, id: r.id, prioridad: r.tipo === 'amenaza' ? 1 : 2, negocio: nombreDe(r.business_id), creado_en: r.creado_en,
        resumen: r.tipo === 'amenaza' ? r.motivo : `Cobraron ${r.precio_cobrado} y el precio es ${r.precio_publicado}`, detalle: { producto: r.producto, precio_cobrado: r.precio_cobrado, precio_publicado: r.precio_publicado, fecha: r.fecha, texto: r.texto } })),
      ...db.apelaciones.filter((a) => a.estado === 'en_revision').map((a) => { const r = db.resenas.find((x) => x.id === a.resena_id); return { tipo: 'apelacion', id: a.id, prioridad: 2, negocio: nombreDe(a.business_id), creado_en: a.creado_en,
        resumen: a.motivo, detalle: { texto: a.texto, resena: vistaResena(r), reserva: db.reservations.find((x) => x.id === r.reserva_id)?.codigo || null, calificacion_cliente: db.calificaciones_cliente.find((c) => c.reserva_id && c.reserva_id === r.reserva_id)?.estrellas ?? null } }; }),
      ...db.price_checks.filter((c) => c.estado === 'en_revision').map((c) => { const p = db.products.find((x) => x.id === c.product_id); return { tipo: 'precio', id: c.id, prioridad: 2, negocio: nombreDe(p.business_id), creado_en: c.creado_en,
        resumen: p.nombre, detalle: { precio_cop: p.precio_cop, mediana: c.mediana, razon: c.razon, replica: c.replica_texto } }; }),
      ...db.resenas.filter((r) => r.estado === 'en_moderacion').map((r) => ({ tipo: 'resena', id: r.id, prioridad: 3, negocio: nombreDe(r.business_id), creado_en: r.creado_en, resumen: r.texto || `${r.estrellas} de 5, sin texto`, detalle: { resena: vistaResena(r) } })),
      ...db.media.filter((m) => m.estado === 'en_moderacion').map((m) => ({ tipo: 'video', id: m.id, prioridad: 3, negocio: nombreDe(m.business_id), creado_en: m.creado_en, resumen: m.titulo || 'Video sin título', detalle: { archivo: m.archivo } })),
    ];
    res.json(casos.sort((a, b) => a.prioridad - b.prioridad || a.creado_en.localeCompare(b.creado_en)));
  });
  api.patch('/admin/cola/:tipo/:id', admin, (req, res) => {
    const { tipo } = req.params, id = num(req.params.id);
    const accion = V.uno(req.body?.accion, 'decisión', ['aceptar', 'rechazar']);
    const motivo = V.texto(req.body.motivo, 'motivo', { min: 5, max: 300 });
    const si = accion === 'aceptar';
    const cierre = { resuelto_por: req.usuario.id, resuelto_en: new Date().toISOString(), resolucion: motivo };
    const de = (coleccion, estado, f = () => true) => db[coleccion].find((x) => x.id === id && x.estado === estado && f(x)) || fallar(404, 'Ese caso ya fue resuelto.');
    let negocio_id;
    if (tipo === 'apelacion') {
      const a = de('apelaciones', 'en_revision');
      const r = db.resenas.find((x) => x.id === a.resena_id);
      Object.assign(a, cierre, { estado: si ? 'aceptada' : 'rechazada' });
      r.estado = si ? 'rechazada' : 'publicada';
      negocio_id = a.business_id;
      avisarNegocio(db.businesses.find((b) => b.id === negocio_id), si ? 'Retiramos la reseña' : 'La reseña se mantiene', motivo, '#/negocio/proteccion');
      notificar(r.autor_id, si ? 'Retiramos tu reseña' : 'Tu reseña se mantiene', motivo, '#/notificaciones');
    } else if (tipo === 'cobro' || tipo === 'amenaza') {
      const r = de('reportes', 'en_revision', (x) => x.tipo === tipo);
      Object.assign(r, cierre, { estado: si ? 'aceptada' : 'rechazada' });
      negocio_id = r.business_id;
      const b = db.businesses.find((x) => x.id === negocio_id);
      if (tipo === 'amenaza') avisarNegocio(b, 'Revisamos tu reporte', motivo, '#/negocio/proteccion');
      else { if (si) avisarNegocio(b, 'Revisa lo que cobras', `${r.producto}: ${motivo}`, '#/negocio/vitrina/2'); notificar(r.autor_id, 'Revisamos tu reporte de cobro', motivo, '#/notificaciones'); }
    } else if (tipo === 'precio') {
      const c = de('price_checks', 'en_revision');
      const p = db.products.find((x) => x.id === c.product_id);
      const b = db.businesses.find((x) => x.id === p.business_id);
      Object.assign(c, { estado: si ? 'aprobado' : 'confirmado_abusivo', motivo, revisado_por: req.usuario.id, revisado_en: cierre.resuelto_en });
      negocio_id = b.id;
      avisarNegocio(b, si ? 'Aprobamos tu precio' : 'Ajusta un precio para volver a publicarlo', `${p.nombre}: ${motivo}`, '#/negocio/vitrina/2');
    } else if (tipo === 'resena') {
      const r = de('resenas', 'en_moderacion');
      Object.assign(r, { estado: si ? 'oculta_hasta_publicar' : 'rechazada', moderada_por: req.usuario.id, motivo_moderacion: motivo });
      negocio_id = r.business_id;
      publicar();
    } else if (tipo === 'video') {
      const m = de('media', 'en_moderacion');
      Object.assign(m, { estado: si ? 'publicado' : 'rechazado', motivo });
      negocio_id = m.business_id;
      avisarNegocio(db.businesses.find((b) => b.id === negocio_id), si ? 'Tu video ya se ve' : 'Tu video no se publicó', motivo, '#/negocio/vitrina/3');
    } else fallar(404, 'Tipo de caso desconocido.');
    auditar(req, `resolver:${tipo}:${id}:${accion}`, db.businesses.find((b) => b.id === negocio_id));
    res.json({ ok: true });
  });
  // Solo para la demostración: adelanta el plazo de 7 días de las reseñas ya moderadas.
  api.post('/admin/simular-7-dias', admin, (req, res) => {
    if (process.env.DEMO === '0') fallar(404, 'No disponible.');
    const n = R.publicarListas(db, Date.now() + C.DIAS_CIEGA * R.DIA_MS + 1000).length;
    auditar(req, `simular_7_dias:${n}`, null);
    res.json({ publicadas: n });
  });
  const indicadores = () => {
    const vivos = db.businesses.filter((b) => b.visible);
    const cuenta = (f) => vivos.filter((b) => R.formalizacion(b).estado === f).length;
    const precios = vivos.flatMap((b) => productosDe(b).map((p) => estadoPrecio(p, b).estado));
    return {
      negocios: vivos.length, formales: cuenta('formal'), en_formalizacion: cuenta('en_formalizacion'), solo_digitales: cuenta('digital'), registrados_por_misioneros: vivos.filter((b) => b.creado_por_misionero_id).length,
      productos: precios.length, precios_justos: precios.filter((e) => e === 'justo').length, precios_altos: precios.filter((e) => e === 'alto').length, precios_en_revision: precios.filter((e) => e === 'en_revision').length,
      reservas: db.reservations.length, reservas_completadas: db.reservations.filter((r) => r.estado === 'completada').length, resenas_publicadas: db.resenas.filter((r) => r.estado === 'publicada').length,
      por_barrio: Object.fromEntries(Object.keys(C.BARRIOS).map((x) => [x, vivos.filter((b) => b.barrio === x).length])),
    };
  };
  api.get('/admin/indicadores', admin, (req, res) => res.json(indicadores()));
  api.get('/admin/indicadores.csv', admin, (req, res) => {
    const { por_barrio, ...resto } = indicadores();
    const filas = [...Object.entries(resto), ...Object.entries(por_barrio).map(([b, n]) => [`negocios en ${b}`, n])];
    res.attachment('indicadores-turitmo.csv').type('text/csv').send(`﻿indicador,valor\n${filas.map((f) => f.join(',')).join('\n')}\n`);
  });

  // ---------- Rutas, eventos, avisos y créditos ----------
  const rutasCalculadas = new Map();
  const paradasDe = (r) => R.ordenarRecorrido(db.businesses.filter((b) => b.visible && productosDe(b).length && r.barrios.includes(b.barrio) && r.categorias.includes(b.categoria)));
  const vistaRuta = (r) => {
    const paradas = paradasDe(r);
    const directos = paradas.slice(1).map((b, i) => R.distanciaM(paradas[i].puntos[0], b.puntos[0]));
    const real = rutasCalculadas.get(`${r.id}:${paradas.map((b) => b.id)}`);
    const tramos = real?.tramos || directos;
    const metros = tramos.reduce((s, x) => s + x, 0);
    return { id: r.id, nombre: r.nombre, descripcion: r.descripcion, foto: r.foto, metros: Math.round(metros), minutos: R.minutosAPie(metros), por_calles: !!real, linea: real?.linea || paradas.map((b) => [b.puntos[0].lng, b.puntos[0].lat]),
      desde: Math.min(...paradas.flatMap((b) => productosDe(b).map((p) => p.precio_cop))),
      paradas: paradas.map((b, i) => ({ ...tarjeta({ negocio: b, punto: b.puntos[0], metros: 0 }), tramo_min: i ? R.minutosAPie(tramos[i - 1]) : 0 })) };
  };
  api.get('/rutas', (req, res) => res.json(db.rutas.filter((r) => paradasDe(r).length > 1).map(vistaRuta)));
  api.get('/rutas/:id', async (req, res) => {
    const r = db.rutas.find((x) => x.id === num(req.params.id)) || fallar(404, 'No encontramos esa ruta.');
    const paradas = paradasDe(r);
    if (paradas.length < 2) fallar(404, 'Esa ruta no tiene paradas activas.');
    const clave = `${r.id}:${paradas.map((b) => b.id)}`;
    if (!rutasCalculadas.has(clave)) { const x = await rutaAPie(paradas.map((b) => b.puntos[0])); if (x) rutasCalculadas.set(clave, x); }
    res.json(vistaRuta(r));
  });
  // «Cómo llegar»: la posición no se guarda; se redondea y solo se usa para pedir esta ruta.
  api.post('/como-llegar', limite(200, 10), async (req, res) => {
    const b = negocioPublico(String(req.body?.negocio_id));
    const lat = Number(req.body.lat), lng = Number(req.body.lng);
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) fallar(400, 'No tenemos tu ubicación de partida.');
    const { punto, metros } = R.cercania(b, { lat, lng });
    const real = metros < 30000 ? await rutaAPie([{ lat, lng }, punto]) : null;
    const m = real?.metros ?? metros;
    res.json({ punto, metros: Math.round(m), minutos: R.minutosAPie(m), por_calles: !!real, linea: real?.linea || [[lng, lat], [punto.lng, punto.lat]] });
  });
  api.get('/eventos', (req, res) => {
    const hoy = R.ahoraLocal().fecha;
    res.json(db.eventos.filter((e) => e.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((e) => ({ ...e,
      participan: db.businesses.filter((b) => b.visible && e.categorias.includes(b.categoria) && R.cercania(b, e).metros < 1500).map((b) => ({ id: b.id, nombre: b.nombre })) })));
  });
  api.get('/notificaciones', conRol(), (req, res) => res.json(db.notificaciones.filter((n) => n.user_id === req.usuario.id).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).slice(0, 50)));
  api.post('/notificaciones/leidas', conRol(), (req, res) => { db.notificaciones.forEach((n) => { if (n.user_id === req.usuario.id) n.leida = true; }); res.json({ ok: true }); });
  api.get('/creditos-imagenes', (req, res) => {
    const usadas = new Set(['carrito-frutas-cartagena', 'atardecer-bahia-cartagena', ...db.businesses.map((b) => b.foto), ...db.products.map((p) => p.foto), ...db.rutas.map((r) => r.foto)]);
    res.json(creditos.map((c) => ({ ...c, usada: usadas.has(c.img) })));
  });

  api.use((req, res) => res.status(404).json({ error: 'No encontramos eso.' }));
  app.use((req, res) => res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>TURitmo</title><p>No encontramos esa página. <a href="/">Volver a TURitmo</a></p>'));
  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    const estado = err.estado || (err.status >= 400 && err.status < 500 ? err.status : 500);
    if (estado === 500) console.error(`${req.method} ${req.path}:`, err.stack);
    const texto = err.estado ? err.message : estado === 413 ? 'El archivo pesa demasiado. El máximo es 15 MB.' : estado < 500 ? 'No entendimos la petición.' : 'Algo falló de nuestro lado. Intenta otra vez.';
    res.status(estado).json({ error: texto, campo: err.campo });
  });
  setInterval(publicar, 3600000).unref();
  return app;
}

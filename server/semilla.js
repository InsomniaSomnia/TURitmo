// Datos de ejemplo: negocios, personas y reseñas son FICTICIOS (es_demo: true).
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { BARRIOS } from './config.js';
import { evaluarPrecio, ahoraLocal, sumarDias, diaSemana, DIA_MS } from './reglas.js';

const leer = (f) => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));

export function crearSemilla(ahora = Date.now()) {
  const hace = (dias) => new Date(ahora - dias * DIA_MS).toISOString();
  const hoy = ahoraLocal(new Date(ahora)).fecha;
  const db = {
    version: 1, secreto: null, seq: {},
    users: [], sesiones: [], businesses: [], products: [], price_checks: [], reservations: [], visit_proofs: [],
    resenas: [], calificaciones_cliente: [], apelaciones: [], reportes: [], media: [], notificaciones: [], audit_log: [],
    rutas: [], eventos: [],
  };
  const conDemo = process.env.DEMO !== '0';
  if (!conDemo) return db;

  const cuentas = leer('cuentas-demo.json');
  const rolDe = { turista: 'turista', emprendedor: 'emprendedor', emprendedor2: 'emprendedor', misionero: 'misionero', admin: 'admin' };
  const id = {};
  for (const [clave, rol] of Object.entries(rolDe)) {
    const c = cuentas[clave];
    id[clave] = db.users.length + 1;
    db.users.push({ id: id[clave], rol, demo: clave, nombre: c.nombre, email: c.email || null, celular: c.celular || null,
      hash_clave: bcrypt.hashSync(c.clave, 10), idioma: 'es', creado_en: hace(30), es_demo: true });
  }

  leer('negocios-demo.json').forEach((n, i) => {
    const bid = i + 1;
    const owner = { 'Cocina de Doña Eneida': id.emprendedor, 'Lancha Don Wilmer': id.emprendedor2 }[n.nombre] || null;
    db.businesses.push({
      id: bid, owner_id: owner, creado_por_misionero_id: owner ? id.misionero : null,
      nombre: n.nombre, tipo_actor: n.tipo, categoria: n.categoria, subtitulo: n.subtitulo, barrio: n.barrio, zona: BARRIOS[n.barrio].zona,
      puntos: n.puntos, descripcion: n.descripcion, horario: n.horario, dias_bloqueados: [],
      rnt_numero: n.rnt || null, dimar_numero: n.dimar || null, tarjeta_prof_numero: n.tarjeta || null, pasos: n.pasos || {},
      capacidad: n.capacidad || null, whatsapp: null, redes: n.redes || {}, busca_socio: n.busca_socio || '',
      foto: n.foto || null, cedula_hash: null, consentimiento: { fecha: hace(25), misionero_id: owner ? id.misionero : null },
      visible: true, creado_en: hace(25), es_demo: true,
    });
    for (const [nombre, precio, unidad, tipo, foto, descripcion] of n.productos) {
      db.products.push({ id: db.products.length + 1, business_id: bid, nombre, descripcion: descripcion || '', precio_cop: precio,
        unidad, tipo_producto: tipo, foto: foto || null, activo: true, creado_en: hace(24), es_demo: true });
    }
  });
  const negocio = (nombre) => db.businesses.find((b) => b.nombre === nombre);
  const producto = (nombre) => db.products.find((p) => p.nombre === nombre);

  for (const p of db.products) {
    const b = db.businesses[p.business_id - 1];
    const comparables = db.products.filter((o) => o.business_id !== b.id && o.tipo_producto === p.tipo_producto
      && o.unidad === p.unidad && db.businesses[o.business_id - 1].zona === b.zona).map((o) => o.precio_cop);
    db.price_checks.push({ id: p.id, product_id: p.id, ...evaluarPrecio(p.precio_cop, comparables), replica_texto: '', motivo: '', revisado_por: null, revisado_en: null, creado_en: hace(24) });
  }

  let nRes = 0;
  const reserva = (p, cliente, dias, hora, personas, estado, extra = {}) => {
    const r = { id: ++nRes, business_id: p.business_id, product_id: p.id, producto: p.nombre, precio_cop: p.precio_cop, unidad: p.unidad,
      tourist_id: null, cliente, celular: '', nota: '', fecha: sumarDias(hoy, dias), hora, personas, estado,
      codigo: `TR-${String(4780 + nRes)}`, token: `demo-${nRes}-${ahora.toString(36)}${Math.random().toString(36).slice(2, 12)}`,
      creado_en: hace(Math.max(1, 2 - dias)), historial: [{ estado: 'pendiente', en: hace(Math.max(1, 2 - dias)), por: cliente }], es_demo: true, ...extra };
    if (estado !== 'pendiente') r.historial.push({ estado: 'confirmada', en: hace(Math.max(0.5, 1 - dias)), por: 'Carlos Pérez, en nombre del negocio' });
    if (estado === 'completada') r.historial.push({ estado: 'completada', en: hace(-dias), por: 'el negocio' });
    db.reservations.push(r);
    return r;
  };
  let nRev = 0;
  const resena = (nombreNegocio, autor, estrellas, texto, dias, extra = {}) => {
    const r = { id: ++nRev, business_id: negocio(nombreNegocio).id, reserva_id: null, visita_id: null, autor_id: null, autor, estrellas,
      pago_publicado: true, etiquetas: [], texto, origen: 'reserva', estado: 'publicada', visible_en: hace(dias - 7),
      creado_en: hace(dias), publicada_en: hace(dias - 1), es_demo: true, ...extra };
    db.resenas.push(r);
    return r;
  };
  for (const r of leer('resenas-demo.json')) resena(r.negocio, r.autor, r.estrellas, r.texto, r.dias, r.extra);

  // Visible de inmediato en el recorrido: una pendiente, una confirmada y una completada sin calificar.
  const abierto = (d) => { while (diaSemana(sumarDias(hoy, d)) === 1) d++; return d; };
  const mojarra = producto('Mojarra frita con patacón');
  const laura = { tourist_id: id.turista };
  reserva(mojarra, 'Laura Gómez', abierto(1), '13:00', 2, 'pendiente', laura);
  reserva(producto('Cazuela de mariscos'), 'Andrés Ruiz', abierto(2), '12:00', 4, 'confirmada');
  reserva(mojarra, 'Laura Gómez', -2, '13:00', 2, 'completada', laura);
  const mark = reserva(mojarra, 'Mark T.', -6, '14:00', 1, 'completada');
  const apelada = resena('Cocina de Doña Eneida', 'Mark · Toronto', 1, 'Me cobraron de más.', 6, { reserva_id: mark.id, pago_publicado: false, estado: 'en_apelacion' });
  db.calificaciones_cliente.push({ id: 1, reserva_id: mark.id, business_id: mark.business_id, estrellas: 3, etiquetas: ['Puntual'], creado_en: hace(5) });
  db.apelaciones.push({ id: 1, resena_id: apelada.id, business_id: apelada.business_id, motivo: 'El precio fue el publicado',
    texto: 'Cobré el precio que está en la app y tengo el recibo.', estado: 'en_revision', resolucion: '', resuelto_por: null, creado_en: hace(1) });

  db.rutas = leer('rutas-demo.json');
  const finDe = (dow) => { let d = 0; while (diaSemana(sumarDias(hoy, d)) !== dow) d++; return sumarDias(hoy, d); };
  db.eventos = [
    { id: 1, nombre: 'Feria del Malecón', fecha: finDe(6), hora: '16:00', lugar: 'Parque Lineal de Crespo', ...punto('Crespo'), categorias: ['comida', 'artesania', 'recuerdos'] },
    { id: 2, nombre: 'Noche de tambores en Playa Azul', fecha: finDe(5), hora: '19:00', lugar: 'Playa Azul', ...punto('Playa Azul'), categorias: ['comida', 'otros'] },
    { id: 3, nombre: 'Taller de trenzado en Las Bóvedas', fecha: finDe(0), hora: '10:00', lugar: 'San Diego', ...punto('San Diego'), categorias: ['artesania'] },
  ].map((e) => ({ ...e, es_demo: true }));
  const avisar = (user_id, titulo, texto, enlace) => db.notificaciones.push({ id: db.notificaciones.length + 1, user_id, titulo, texto, enlace, leida: false, creado_en: hace(0.1) });
  avisar(id.emprendedor, 'Laura Gómez quiere reservar', 'Mojarra frita con patacón · 2 personas. Confírmala o recházala.', '#/negocio/reservas');
  avisar(id.turista, 'Califica tu visita', 'Cocina de Doña Eneida: cuéntanos cómo te fue. Tu calificación es ciega.', `#/reserva/3`);
  return db;
}
const punto = (b) => ({ lat: BARRIOS[b].lat, lng: BARRIOS[b].lng });

process.env.NODE_ENV = 'test';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
const { crearApp } = await import('../server/app.js');
const { abrirAlmacen } = await import('../server/store.js');
const { ahoraLocal, sumarDias } = await import('../server/reglas.js');

let servidor, base, db;
before(() => new Promise((ok) => {
  const almacen = abrirAlmacen(null);
  db = almacen.db;
  servidor = crearApp(almacen).listen(0, () => { base = `http://localhost:${servidor.address().port}/api`; ok(); });
}));
after(() => servidor.close());

function persona() {
  let cookie = '';
  return async (metodo, ruta, cuerpo, cabeceras = {}) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'X-TURitmo': '1', 'Content-Type': 'application/json', cookie, ...cabeceras }, body: cuerpo && JSON.stringify(cuerpo) });
    const s = r.headers.get('set-cookie'); if (s) cookie = s.split(';')[0];
    return { estado: r.status, ...(await r.json().then((d) => ({ d }))) };
  };
}
const demo = async (rol) => { const p = persona(); assert.equal((await p('POST', '/auth/demo', { rol })).estado, 200); return p; };
const negocio = (nombre) => db.businesses.find((b) => b.nombre === nombre);
const producto = (nombre) => db.products.find((p) => p.nombre === nombre);
const ENEIDA = () => negocio('Cocina de Doña Eneida').id;
const libre = async (p, id, n = 0) => { const dias = (await p('GET', `/negocios/${id}/disponibilidad`)).d; const x = dias.slice(3).flatMap((d) => d.franjas.filter((f) => f.libre).map((f) => ({ fecha: d.fecha, hora: f.hora }))); return x[n]; };
const reservar = async (p, cuando) => p('POST', '/reservas', { product_id: producto('Mojarra frita con patacón').id, nombre: 'Ana Prueba', celular: '3001234567', personas: 2, consentimiento: true, ...cuando });
const registro = (celular, extra = {}) => ({ consentimiento: true, tipo_actor: 'restaurante', nombre: 'Persona Prueba', negocio: 'Negocio Prueba', cedula: '1047300200', celular, pin: '5907', barrio: 'Crespo',
  puntos: [{ nombre: 'Puesto', tipo: 'local', lat: 10.448, lng: -75.517 }], productos: [{ nombre: 'Sopa', precio_cop: 20000, unidad: 'persona', tipo_producto: 'plato' }], ...extra });

test('el feed llega ordenado por distancia, sin repetir negocio y sin datos privados', async () => {
  const { d } = await persona()('POST', '/feed', { barrio: 'Crespo', limite: 60 });
  const m = d.items.map((x) => x.metros);
  assert.deepEqual(m, [...m].sort((a, b) => a - b));
  assert.equal(new Set(d.items.map((x) => x.id)).size, d.items.length);
  assert.doesNotMatch(JSON.stringify(d), /cedula|hash|owner_id|consentimiento/);
});
test('sin la cabecera propia no se puede escribir (CSRF)', async () => {
  assert.equal((await persona()('POST', '/auth/demo', { rol: 'admin' }, { 'X-TURitmo': '' })).estado, 403);
});
test('flujo completo: reserva, confirma, QR, califican ambos, modera, apela y el admin resuelve', async () => {
  const turista = persona(), eneida = await demo('emprendedor'), admin = await demo('admin');
  const cuando = await libre(turista, ENEIDA());
  const r = (await reservar(turista, cuando)).d;
  const llave = { 'X-Reserva': r.token };
  assert.equal((await reservar(persona(), cuando)).estado, 409, 'no hay doble reserva de la misma franja');
  assert.equal((await turista('GET', `/reservas/${r.id}`)).estado, 404, 'sin el enlace único no se ve');
  assert.equal((await turista('PATCH', `/reservas/${r.id}`, { estado: 'confirmada' }, llave)).estado, 403);
  const calificar = () => turista('POST', '/resenas', { reserva_id: r.id, estrellas: 2, pago_publicado: true, texto: 'Texto de prueba único' }, llave);
  assert.equal((await calificar()).estado, 409, 'no se califica sin visita');
  assert.equal((await eneida('PATCH', `/reservas/${r.id}`, { estado: 'confirmada' })).estado, 200);
  assert.equal((await eneida('PATCH', `/reservas/${r.id}`, { estado: 'completada' })).estado, 409, 'sin QR no se completa antes de la hora');

  const { firmaDe } = { firmaDe: (await turista('GET', `/reservas/${r.id}`, null, llave)).d.qr };
  assert.match(firmaDe, /^data:image\/png/);
  const crypto = await import('node:crypto');
  const c = Buffer.from(JSON.stringify({ k: 'reserva', r: r.id, exp: Date.now() + 1e6 })).toString('base64url');
  const token = `${c}.${crypto.createHmac('sha256', db.secreto).update(c).digest('base64url')}`;
  const wilmer = await demo('emprendedor2');
  assert.equal((await wilmer('POST', '/visitas/reserva', { token })).estado, 403, 'otro negocio no completa esta visita');
  assert.equal((await eneida('POST', '/visitas/reserva', { token: `${c}.falso` })).estado, 400);
  assert.equal((await eneida('POST', '/visitas/reserva', { token })).estado, 200);

  assert.equal((await calificar()).estado, 201);
  assert.equal((await calificar()).estado, 409, 'una sola calificación por visita');
  const publicas = async () => (await persona()('GET', `/negocios/${ENEIDA()}/resenas`)).d;
  const resena = db.resenas.at(-1);
  const ve = async () => (await publicas()).some((x) => x.id === resena.id);
  assert.equal(await ve(), false);
  await admin('PATCH', `/admin/cola/resena/${resena.id}`, { accion: 'aceptar', motivo: 'Cumple las normas' });
  assert.equal(await ve(), false, 'moderada, pero sigue ciega');
  assert.doesNotMatch(JSON.stringify((await eneida('GET', `/negocios/${ENEIDA()}/gestion`)).d), /Texto de prueba único/, 'el negocio tampoco la ve antes de calificar');
  assert.equal((await eneida('POST', '/calificaciones-cliente', { reserva_id: r.id, estrellas: 5 })).estado, 201);
  assert.equal(await ve(), true);
  assert.equal((await wilmer('POST', '/apelaciones', { resena_id: resena.id, motivo: 'Otro', texto: 'No es mía' })).estado, 403);
  assert.equal((await eneida('POST', '/apelaciones', { resena_id: resena.id, motivo: 'Otro', texto: 'No es justa' })).estado, 201);
  assert.equal(await ve(), false, 'apelada: oculta al público');
  const caso = (await admin('GET', '/admin/cola')).d.find((x) => x.tipo === 'apelacion' && x.detalle.resena.id === resena.id);
  assert.ok(caso, 'y visible para el administrador');
  await admin('PATCH', `/admin/cola/apelacion/${caso.id}`, { accion: 'rechazar', motivo: 'La reseña es válida' });
  assert.equal(await ve(), true);
});
test('RNT y DIMAR: no hay reservas sin número, y se abren al registrarlo', async () => {
  const wilmer = await demo('emprendedor2');
  const b = negocio('Lancha Don Wilmer');
  const datos = async () => ({ product_id: producto('Paseo por la ciénaga · 2 h').id, nombre: 'Ana Prueba', celular: '3001234567', personas: 4, consentimiento: true, ...(await libre(wilmer, b.id)) });
  const r = await persona()('POST', '/reservas', await datos());
  assert.equal(r.estado, 409); assert.match(r.d.error, /DIMAR/);
  assert.equal((await wilmer('PATCH', `/negocios/${b.id}/formalizacion/dimar`, { estado: 'hecho', numero: '?' })).estado, 400);
  assert.equal((await wilmer('PATCH', `/negocios/${b.id}/formalizacion/dimar`, { estado: 'hecho', numero: 'CP-12345' })).estado, 200);
  assert.equal((await persona()('POST', '/reservas', await datos())).estado, 201);
  assert.equal((await persona()('POST', '/reservas', { ...(await datos()), personas: 7 })).estado, 400, 'respeta la capacidad');
});
test('autorización por rol y propiedad', async () => {
  const eneida = await demo('emprendedor'), turista = await demo('turista'), carlos = await demo('misionero');
  const ajeno = negocio('Fritos de la Seño Ana').id;
  for (const p of [eneida, turista, carlos]) assert.equal((await p('PATCH', `/negocios/${ajeno}`, { descripcion: 'x' })).estado, 403);
  assert.equal((await persona()('PATCH', `/negocios/${ajeno}`, { descripcion: 'x' })).estado, 401);
  for (const p of [eneida, turista, carlos]) assert.equal((await p('GET', '/admin/cola')).estado, 403);
  assert.equal((await carlos('PATCH', `/negocios/${ENEIDA()}`, { busca_socio: 'Guía' })).estado, 200);
  const log = db.audit_log.at(-1);
  assert.equal(log.rol, 'misionero'); assert.equal(log.en_nombre_de, negocio('Cocina de Doña Eneida').owner_id);
});
test('un misionero registra un negocio con tres productos; la cédula no queda en claro', async () => {
  const carlos = await demo('misionero');
  const p = (nombre, precio_cop) => ({ nombre, precio_cop, unidad: 'persona', tipo_producto: 'plato' });
  const r = await carlos('POST', '/negocios', registro('3015550101', { productos: [p('Uno', 30000), p('Dos', 32000), p('Carísimo', 900000)] }));
  assert.equal(r.estado, 201, r.d.error);
  assert.equal(r.d.usuario.rol, 'misionero', 'el misionero conserva su sesión');
  assert.doesNotMatch(JSON.stringify(db), /1047300200/);
  const ficha = (await persona()('GET', `/negocios/${r.d.negocio_id}`)).d;
  assert.equal(ficha.productos.find((x) => x.nombre === 'Carísimo').precio.estado, 'en_revision');
  assert.ok((await (await demo('admin'))('GET', '/admin/cola')).d.some((x) => x.tipo === 'precio' && x.resumen === 'Carísimo'));
  const dueno = persona();
  assert.equal((await dueno('POST', '/auth/login', { usuario: '301 555 0101', clave: '5907' })).estado, 200);
  assert.equal((await dueno('DELETE', '/cuenta')).estado, 200);
  assert.equal((await persona()('GET', `/negocios/${r.d.negocio_id}`)).estado, 404);
});
test('validación del registro', async () => {
  const mal = async (extra, campo) => { const r = await persona()('POST', '/negocios', registro('3015550199', extra)); assert.equal(r.estado, 400); assert.equal(r.d.campo, campo); };
  await mal({ cedula: '10473' }, 'cedula'); await mal({ consentimiento: false }, 'consentimiento'); await mal({ pin: '1111' }, 'pin');
  await mal({ puntos: [{ nombre: 'Bogotá', tipo: 'local', lat: 4.6, lng: -74 }] }, 'punto'); await mal({ productos: [] }, 'productos'); await mal({ celular: '300 555 01' }, 'celular');
});
test('el QR del lugar da una sola calificación', async () => {
  const eneida = await demo('emprendedor'), t = persona();
  const { token } = (await eneida('GET', `/negocios/${ENEIDA()}/qr`)).d;
  assert.equal((await t('POST', '/resenas', { visita: 'inventada', estrellas: 1, pago_publicado: true, nombre: 'Eva' })).estado, 403);
  const { visita } = (await t('POST', '/visitas/qr', { token })).d;
  const c = { visita, estrellas: 5, pago_publicado: true, nombre: 'Eva' };
  assert.equal((await t('POST', '/resenas', c)).estado, 201);
  assert.equal((await t('POST', '/resenas', c)).estado, 409);
});
test('subidas: se rechaza lo que no es imagen o video', async () => {
  const eneida = await demo('emprendedor');
  const r = await eneida('POST', `/negocios/${ENEIDA()}/subidas`, { a: 1 });
  assert.equal(r.estado, 400);
  assert.equal((await eneida('PATCH', `/negocios/${ENEIDA()}`, { foto: '../../etc/passwd' })).estado, 400);
});
test('reservas con fecha pasada o inválida se rechazan', async () => {
  for (const fecha of [sumarDias(ahoraLocal().fecha, -1), '2026-02-31', 'mañana']) assert.equal((await reservar(persona(), { fecha, hora: '13:00' })).estado, 400);
});

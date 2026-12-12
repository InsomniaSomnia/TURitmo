import { html, $, POST, cuando } from '../nucleo.js';
import { ic, cabecera, aviso, campo, estrellas, opciones, usarOpciones, elegidas, enviar, vacio } from '../ui.js';
import { gestion } from './negocio.js';
import { ir } from '../app.js';

const EST = { en_revision: ['rev', 'reloj', 'En revisión'], aceptada: ['ok', 'check', 'Resuelto a tu favor'], rechazada: ['nada', 'info', 'Resuelto'] };
const chip = (e) => html`<span class="est ${EST[e][0]}">${ic(EST[e][1], 'p')}${EST[e][2]}</span>`;
const NOM = { apelacion: 'Apelación de reseña', amenaza: 'Reporte de amenaza' };
const peligro = html`<div class="tarj roja pila m"><b class="rojo fila" style="gap:8px">${ic('alto')}Si estás en peligro ahora, llama al 123</b><a class="btn rep-sec" href="tel:123">${ic('telefono')}Llamar al 123</a></div>`;
export async function proteccion() {
  const n = await gestion(); const op = (h, i, a, b) => html`<a class="tarj verde-t fila" href="${h}"><span class="redondo">${ic(i)}</span><span class="crece"><b class="titulo" style="font-size:1.125rem">${a}</b><br>${b}</span>${ic('sigue')}</a>`;
  return { titulo: 'Protección', html: html`${cabecera('Protección')}<div class="pag" data-escalon><h2 style="font-size:1.6rem">¿Qué pasó?</h2><p>Toca una opción. Te ayudamos.</p>${op('#/negocio/resenas', 'chat', 'Una reseña no es justa', 'Pide que la revisemos')}${op('#/negocio/amenaza', 'bandera', 'Me presionaron o amenazaron', 'Cuéntanos en privado')}${peligro}${n.casos.length > 0 && html`<section class="pila"><h2>Tus casos</h2>${n.casos.map((c) => html`<a class="tarj fila" href="#/negocio/caso/${c.tipo}-${c.id}"><span class="crece"><b>${NOM[c.tipo]}</b><br><span class="gris peq">${c.motivo} · ${cuando(c.creado_en)}</span></span>${chip(c.estado)}</a>`)}</section>`}</div>` };
}
const formulario = (el, mandar) => { usarOpciones(el); $('#f', el).onsubmit = (e) => { e.preventDefault(); enviar($('.pie .btn', el), el, async () => { const motivo = elegidas(el, 'motivo'); if (!motivo) throw Object.assign(new Error('Elige una opción.'), { campo: 'motivo' }); const texto = $('textarea', el).value.trim(); if (texto.length < 5) throw Object.assign(new Error('Cuéntanos un poco más.'), { campo: 'texto' }); await mandar(motivo, texto); }); }; };
export async function apelar({ params }) {
  const r = (await gestion()).resenas.find((x) => x.id === Number(params.id) && x.estado === 'publicada' && !x.apelacion);
  if (!r) { ir('#/negocio/resenas', true); return null; }
  return { titulo: 'Apelar una reseña', pie: true, html: html`${cabecera('Apelar una reseña')}<form class="pag" id="f" novalidate><article class="tarj pila"><div class="fila entre"><b>${r.autor}</b>${estrellas(r.estrellas)}</div><p>«${r.texto || 'Sin comentario'}»</p><span class="gris peq">${cuando(r.creado_en)}</span></article>${aviso('Mientras revisamos, la reseña no se muestra al público.', 'a', 'ojo')}<div class="campo" data-campo="motivo"><span class="etq">¿Por qué no es justa?</span>${opciones('motivo', ['El precio fue el publicado', 'No vino', 'Lenguaje ofensivo', 'Otro'].map((x) => [x, x]))}</div>${campo('texto', 'Explica qué pasó', { area: true, max: 500, pista: 'Ej.: cobré el precio de la app y tengo el recibo' })}</form><div class="pie"><button class="btn rep" form="f">${ic('ir')}Enviar apelación</button></div>`,
    montar: (el) => formulario(el, async (motivo, texto) => { const { id } = await POST('/apelaciones', { resena_id: r.id, motivo, texto }); ir(`#/negocio/caso/apelacion-${id}`, true); }) };
}
export async function amenaza() {
  const n = await gestion();
  return { titulo: 'Reportar amenaza', pie: true, html: html`${cabecera('Reportar amenaza')}<form class="pag" id="f" novalidate>${aviso('Tu reporte es confidencial: la persona no sabe quién reportó.', 'a', 'candado')}<div class="campo" data-campo="motivo"><span class="etq">¿Qué pasó?</span>${opciones('motivo', ['Me pidió descuento por la reseña', 'Me insultó', 'Me amenazó', 'Otro'].map((x) => [x, x]))}</div>${campo('texto', 'Cuenta qué pasó y con quién', { area: true, max: 500, pista: 'Si fue una reserva, escribe el código' })}${peligro}</form><div class="pie"><button class="btn rep" form="f">${ic('ir')}Enviar reporte</button></div>`,
    montar: (el) => formulario(el, async (motivo, texto) => { const { id } = await POST('/reportes', { tipo: 'amenaza', business_id: n.id, motivo, texto }); ir(`#/negocio/caso/amenaza-${id}`, true); }) };
}
export async function caso({ params }) {
  const n = await gestion(); const [tipo, id] = params.id.split('-'); const c = n.casos.find((x) => x.tipo === tipo && x.id === Number(id));
  if (!c) return { titulo: 'Caso', html: html`${cabecera('Estado del caso')}<div class="pag">${vacio('No encontramos ese caso', 'Mira tus casos en Protección.', html`<a class="btn" href="#/negocio/proteccion">Ver mis casos</a>`)}</div>` };
  const fin = c.estado !== 'en_revision'; const li = (si, a, b) => html`<li class="${si ? 'si' : ''}"><i>${si && ic('check', 'p')}</i><div><b>${a}</b><br><span class="gris peq">${b}</span></div></li>`;
  return { titulo: 'Estado del caso', html: html`${cabecera('Estado del caso', { volver: '#/negocio/proteccion' })}<div class="pag" data-escalon><div class="fila entre envuelve"><h2 style="font-size:1.5rem">${NOM[tipo]}</h2>${chip(c.estado)}</div><ol class="linea">${li(true, 'Recibido', cuando(c.creado_en))}${li(true, 'En revisión', 'El equipo de TURitmo lo revisa')}${li(fin, 'Resuelto', fin ? cuando(c.resuelto_en) : 'Te avisamos en Notificaciones')}</ol>${fin ? html`<div class="tarj pila"><b>Respuesta del equipo</b><p>${c.resolucion}</p></div>` : tipo === 'apelacion' && aviso('La reseña está oculta al público mientras revisamos.', 'a', 'ojo')}<div class="tarj arena pila"><b>${c.motivo}</b><p>${c.texto}</p></div>${tipo === 'apelacion' && !fin && html`<div class="pila"><b>Qué puede pasar</b><p>Se mantiene: la reseña vuelve a verse.</p><p>Se retira: ya no sale en tu perfil.</p></div>`}</div>` };
}

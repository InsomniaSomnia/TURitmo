import { html, $, GET, PATCH, estado, wa, alTocar } from '../nucleo.js';
import { ic, cabecera, barra, numero, aviso, vacio, campo, enviar, escuchar, logo, toast } from '../ui.js';
import { gestion } from './negocio.js';
import { ir, pintar } from '../app.js';

const EST = { hecho: ['ok', 'check', 'Hecho'], en_tramite: ['pend', 'reloj', 'En trámite'], pendiente: ['nada', 'info', 'Pendiente'] };
const chip = (e) => html`<span class="est ${EST[e][0]}">${ic(EST[e][1], 'p')}${EST[e][2]}</span>`;
const apoyo = (n, paso) => wa(null, `Hola. Soy ${n.dueno || n.nombre}, de ${n.nombre}. Necesito apoyo con ${paso ? `el paso «${paso}»` : 'mi camino a la formalidad'} en TURitmo.`);
export async function formalizacion() {
  const n = await gestion(), f = n.formalizacion;
  return { titulo: 'Tu camino a la formalidad', html: html`${cabecera('Tu camino a la formalidad')}<div class="pag" data-escalon><section class="tarj pila m"><div class="fila entre"><b class="precio" style="font-size:2.25rem">${numero(f.porcentaje, ' %')}</b><span class="gris">${f.hechos} de ${f.total} pasos</span></div>${barra(f.porcentaje)}<p>Es opcional. Te abre más clientes y apoyos; tu lugar en la app no cambia.</p></section>
    ${n.pasos.map((p, i) => { const c = html`<span class="redondo" ${p.estado === 'hecho' && html`style="background:var(--sl-marca-oscuro);color:#fff"`}>${p.estado === 'hecho' ? ic('check') : html`<b>${i + 1}</b>`}</span><span class="crece pila" style="gap:4px"><b>${p.nombre}</b><span class="gris peq">${p.corto}</span>${chip(p.estado)}</span>`; return p.id === 'app' ? html`<div class="tarj fila">${c}</div>` : html`<a class="tarj fila" href="#/negocio/formalizacion/${p.id}">${c}${ic('sigue')}</a>`; })}
    <a class="btn most" href="${apoyo(n)}" target="_blank" rel="noopener noreferrer">${ic('chat')}Pedir apoyo</a></div>` };
}
export async function paso({ params }) {
  const n = await gestion(); const p = n.pasos.find((x) => x.id === params.id && x.id !== 'app');
  if (!p) { ir('#/negocio/formalizacion', true); return null; }
  const fila = (i, a, b) => html`<div class="fila" style="align-items:flex-start;padding:12px 0"><span class="redondo">${ic(i)}</span><div><span class="gris peq">${a}</span><p>${b}</p></div></div>`;
  const hecho = p.estado === 'hecho';
  return { titulo: p.nombre, pie: true, html: html`${cabecera(p.nombre)}<form class="pag" id="f" novalidate><div class="fila entre">${chip(p.estado)}${escuchar(`${p.nombre}. ${p.que} Se tramita en: ${p.donde} Te piden: ${p.documentos}`)}</div><div class="lista">${fila('documento', 'Qué es', p.que)}${fila('pin', 'Dónde se tramita', p.donde)}${fila('lista', 'Qué documentos pide', p.documentos)}${fila('reloj', 'Cuánto tarda', p.tiempo)}${fila('estrella', 'Cuánto cuesta', p.costo)}</div>
    ${p.campo && !hecho && html`${campo('numero', p.pide, { max: 20, ayuda: 'Validamos el formato. La consulta con el registro oficial es un paso futuro.' })}${n.bloqueo && aviso('Al registrar este número se abren tus reservas.', 'v', 'check')}`}${p.id === 'matricula' && n.pasos.find((x) => x.id === 'rut').estado !== 'hecho' && aviso('Necesitas el RUT antes de este paso.')}
    ${hecho ? html`<button type="button" class="enlace" data-estado="pendiente">Marcar como pendiente</button>` : html`<button type="button" class="btn claro" data-estado="${p.estado === 'en_tramite' ? 'pendiente' : 'en_tramite'}">${ic('reloj')}${p.estado === 'en_tramite' ? 'Aún no lo empiezo' : 'Ya lo estoy tramitando'}</button>`}</form>
    <div class="pie">${!hecho && html`<button class="btn sec" form="f">${ic('check')}Ya lo tengo</button>`}<a class="btn" href="${apoyo(n, p.nombre)}" target="_blank" rel="noopener noreferrer">${ic('chat')}Pedir apoyo</a></div>`,
  montar(el) {
    const poner = (b, estadoN) => enviar(b, el, async () => { const antes = !!n.bloqueo; const r = await PATCH(`/negocios/${n.id}/formalizacion/${p.id}`, { estado: estadoN, numero: $('#c-numero', el)?.value }); toast(antes && !r.bloqueo ? '¡Listo! Ya puedes recibir reservas' : estadoN === 'hecho' ? `¡Bien! Vas en ${r.formalizacion.porcentaje} %` : 'Guardado'); if (estadoN === 'hecho') ir('#/negocio/formalizacion'); else pintar(); });
    $('#f', el).onsubmit = (e) => { e.preventDefault(); poner($('.pie button', el), 'hecho'); }; alTocar(el, '[data-estado]', (b) => poner(b, b.dataset.estado));
  } };
}
export async function aliados() {
  const n = await gestion(); const todos = await GET(`/negocios/${n.id}/aliados`); let cat = '';
  const tarjeta = (x) => html`<article class="tarj fila">${logo(x)}<span class="crece"><b>${x.nombre}</b><br><span class="gris peq">${x.subtitulo} · ${x.barrio} · ${x.minutos > 60 ? `${Math.round(x.minutos * 0.08)} km` : `${x.minutos} min a pie`}</span>${x.busca_socio && html`<br><span class="peq fuerte">«${x.busca_socio}»</span>`}</span><a class="ico-btn" style="background:var(--sl-mostaza-500);margin:0" href="${wa(x.whatsapp, `Hola, ${x.nombre}. Soy ${n.dueno || n.nombre}, de ${n.nombre}. Los vi en la red de aliados de TURitmo y me gustaría que trabajemos juntos.`)}" target="_blank" rel="noopener noreferrer" aria-label="Escribir a ${x.nombre} por WhatsApp">${ic('chat')}</a></article>`;
  return { titulo: 'Red de aliados', html: html`${cabecera('Red de aliados')}<div class="pag"><div class="carril"><button class="chip" data-cat="" aria-pressed="true">Todos</button>${Object.entries(estado.catalogo.categorias).map(([k, v]) => html`<button class="chip" data-cat="${k}" aria-pressed="false">${ic(k, 'p')}${v}</button>`)}</div>
    <form class="tarj verde-t pila m" id="f">${campo('busca', '¿Qué socio buscas?', { valor: n.busca_socio, max: 80, pista: 'Ej.: guía para combinar almuerzo y manglar', ayuda: 'Se muestra solo a otros negocios. Déjalo vacío si no buscas.' })}<button class="btn chico">Guardar</button></form><div data-l class="pila g"></div></div>`,
  montar(el) {
    const ver = () => { const v = todos.filter((x) => !cat || x.categoria === cat), b = v.filter((x) => x.busca_socio), o = v.filter((x) => !x.busca_socio); $('[data-l]', el).innerHTML = (v.length ? html`${b.length > 0 && html`<section class="pila"><h2>También buscan socio</h2>${b.map(tarjeta)}</section>`}${o.length > 0 && html`<section class="pila"><h2>Cerca de ti</h2>${o.map(tarjeta)}</section>`}` : vacio('Aún no hay aliados aquí', 'Prueba con otra categoría.')).s; };
    ver(); alTocar(el, '[data-cat]', (b) => { cat = b.dataset.cat; el.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b)); ver(); });
    $('#f', el).onsubmit = (e) => { e.preventDefault(); enviar($('#f .btn', el), el, async () => { const busca = $('#c-busca', el).value; await PATCH(`/negocios/${n.id}`, { busca_socio: busca }); toast(busca ? 'Otros negocios verán qué buscas' : 'Guardado'); }); };
  } };
}

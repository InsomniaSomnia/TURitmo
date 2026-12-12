import { html, crudo, $, $$, t, cop, estado, iniciales, alTocar } from './nucleo.js';

const I = {
  volver: '<path d="m15 18-6-6 6-6"/>', sigue: '<path d="m9 18 6-6-6-6"/>', abajo: '<path d="m6 9 6 6 6-6"/>', cerrar: '<path d="M18 6 6 18M6 6l12 12"/>', mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', mapa: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', perfil: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  negocio: '<path d="M4 10v10h16V10M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>', campana: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>',
  corazon: '<path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20z"/>', compartir: '<path d="M12 15V4M8 7l4-4 4 4M5 13v6h14v-6"/>', pin: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', estrella: '<path d="m12 3 2.8 5.7 6.2.9-4.500 4.400 1.100 6.200L12 17.300 6.400 20.200l1.100-6.200L3 9.600l6.200-.9z"/>', calendario: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  chat: '<path d="M21 11.500a8 8 0 0 1-11.700 7.100L4 20l1.400-5A8 8 0 1 1 21 11.500z"/>', check: '<path d="m5 12 5 5 9-10"/>', alto: '<path d="M12 4 3 20h18zM12 10v4M12 17v.01"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', escudo: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 12l2 2 4-4"/>', filtro: '<path d="M4 7h16M7 12h10M10 17h4"/>', ir: '<path d="m4 11 16-7-7 16-2-7z"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', imagen: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.500"/><path d="m20 15-4-4-9 9"/>', video: '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 11 6-3v8l-6-3"/>',
  basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', editar: '<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>', bandera: '<path d="M5 21V4h13l-3 4 3 4H5"/>', telefono: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>', salir: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17v.01"/>',
  voz: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>', documento: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', aliados: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500a6 6 0 0 1 3 5.500"/>',
  puntos: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>', ojo: '<path d="M3 3l18 18M10 6a9 9 0 0 1 11 6 12 12 0 0 1-3 4M6 8a12 12 0 0 0-3 4 9 9 0 0 0 12 5"/>', correo: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 6 8-6"/>', lista: '<path d="M9 6h11M9 12h11M9 18h11M4 6v.01M4 12v.01M4 18v.01"/>',
  grafica: '<path d="M5 20V11M12 20V4M19 20v-6"/>', bandeja: '<path d="M4 13 6 5h12l2 8v6H4zM4 13h5l1 2h4l1-2h5"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>', ruta: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/>', fuera: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', descargar: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>', brujula: '<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>',
  todo: '<rect x="4" y="4" width="6" height="6" rx="1.500"/><rect x="14" y="4" width="6" height="6" rx="1.500"/><rect x="4" y="14" width="6" height="6" rx="1.500"/><rect x="14" y="14" width="6" height="6" rx="1.500"/>',
  comida: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7h-3V7c0-3 2-4 3-4z"/>', guias: '<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', transporte: '<rect x="4" y="5" width="16" height="12" rx="3"/><path d="M4 11h16M9 5v6M15 5v6"/><circle cx="8" cy="18" r="1.800"/><circle cx="16" cy="18" r="1.800"/>', lanchas: '<path d="M4 15h16l-3 5H7zM12 15V3l6 9h-6M9 7l-3 5h3"/>',
  artesania: '<path d="M9 3h6l-1 4c4 2 5 5 5 8a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6c0-3 1-6 5-8zM6 13h12"/>', recuerdos: '<path d="M4 9h16v4H4zM5 13v8h14v-8M12 9v12M12 9S8 9 8 6s4-1 4 3c0-4 4-6 4-3s-4 3-4 3"/>', hospedaje: '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>', otros: '<path d="M5 20V10l7-5 7 5v10zM9 14h6"/>',
};
export const ic = (n, c = '') => crudo(`<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.info}</svg>`);
export const colorDe = (cat) => `var(--sl-tipo-${cat in (estado.catalogo?.categorias || {}) ? cat : 'otros'})`;

// Foto con srcset, o un marcador neutro si no hay una adecuada.
export function foto(f, cat = 'otros', { alt = '', ancho = '100vw', ya = false } = {}) {
  if (!f) return html`<div class="sinfoto" style="--c:${colorDe(cat)}" ${alt ? crudo('role="img"') : ''} aria-label="${alt}">${ic(cat)}</div>`;
  const carga = crudo(ya ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"');
  if (f.startsWith('u/')) return html`<img class="foto" src="/${f}" alt="${alt}" ${carga}>`;
  return html`<img class="foto" src="/img/${f}-480.webp" srcset="/img/${f}-480.webp 480w, /img/${f}-960.webp 960w" sizes="${ancho}" alt="${alt}" ${carga}>`;
}
export const logo = (n) => html`<span class="logo" style="--c:${colorDe(n.categoria)}" aria-hidden="true">${iniciales(n.nombre)}</span>`;

export const cabecera = (titulo, { volver = true, sub = '', accion = '' } = {}) => html`<header class="cab">
  ${volver && html`<a class="ico-btn" href="${volver === true ? '#' : volver}" ${volver === true ? crudo('data-atras') : ''} aria-label="${t('Volver')}">${ic('volver')}</a>`}
  <h1>${titulo}${sub && html`<small>${sub}</small>`}</h1>${accion}</header>`;
export const campana = () => html`<a class="ico-btn ${estado.usuario?.sin_leer ? 'punto-rojo' : ''}" href="#/notificaciones" aria-label="${t('Notificaciones')}">${ic('campana')}</a>`;
export const cabMarca = () => html`<header class="cab marca"><img src="/img/mascota-cabeza.webp" alt="" width="36" height="33"><span class="titulo" style="flex:1">TURitmo</span>${campana()}</header>`;

const PRECIO = { justo: ['justo', 'check', 'Precio justo'], alto: ['alto', 'alto', 'Precio alto'], en_revision: ['rev', 'info', 'En revisión'], aprobado: ['justo', 'check', 'Precio revisado'], confirmado_abusivo: ['mal', 'alto', 'Precio por ajustar'], sin_comparacion: ['nada', 'info', 'Sin comparación aún'] };
export const chipPrecio = (p, pct, brillo) => { const [c, i, x] = PRECIO[p.estado]; return html`<span class="est ${c}" ${brillo && p.estado === 'justo' ? crudo('data-brillo') : ''}>${ic(i, 'p')}${t(x)}${pct != null && p.estado === 'justo' ? ` · ${pct} %` : ''}</span>`; };
const FORMAL = { formal: ['formal', 'Formal'], en_formalizacion: ['enform', 'En formalización'], digital: ['digital', 'Vitrina digital'] };
export const chipFormal = (e) => html`<span class="est ${FORMAL[e][0]}">${ic(e === 'formal' ? 'escudo' : e === 'digital' ? 'negocio' : 'reloj', 'p')}${t(FORMAL[e][1])}</span>`;
const RES = { pendiente: ['pend', 'reloj', 'Pendiente'], confirmada: ['ok', 'check', 'Confirmada'], completada: ['ok', 'check', 'Completada'], cancelada: ['mal', 'cerrar', 'Cancelada'] };
export const chipReserva = (e) => html`<span class="est ${RES[e][0]}">${ic(RES[e][1], 'p')}${t(RES[e][2])}</span>`;
export const estrellas = (n) => html`<span class="estrellas" role="img" aria-label="${t('{n} de 5 estrellas', { n })}">${[1, 2, 3, 4, 5].map((i) => ic('estrella', `lleno ${i > Math.round(n) ? 'no' : ''}`))}</span>`;
export const aviso = (texto, clase = '', icono = 'info') => html`<div class="aviso ${clase}">${ic(icono)}<div>${texto}</div></div>`;
export const pasos = (i, n) => html`<div class="progreso" role="progressbar" aria-valuenow="${i}" aria-valuemin="1" aria-valuemax="${n}" aria-label="${t('Paso {i} de {n}', { i, n })}">${Array.from({ length: n }, (_, k) => html`<i class="${k < i ? 'si' : ''} ${k === i - 1 ? 'ult' : ''}"></i>`)}</div>`;
export const barra = (p) => html`<div class="barra" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`;
export const numero = (n, sufijo = '') => html`<span aria-hidden="true"><span data-contar style="--fin:${Math.round(n)}"></span>${sufijo}</span><span class="sr">${n}${sufijo}</span>`;
export const vacio = (titulo, texto, accion = '') => html`<div class="centro vacio" data-subir><img src="/img/mascota-sentada.webp" alt="" width="170" height="161"><h2>${titulo}</h2><p class="gris">${texto}</p>${accion}</div>`;
export const esqueleto = () => html`<div class="pag" aria-busy="true" aria-label="${t('Cargando')}"><div class="esq" style="height:56px"></div><div class="dos"><div class="esq" style="height:190px"></div><div class="esq" style="height:190px"></div></div><div class="esq" style="height:130px"></div><div class="esq" style="height:130px"></div></div>`;

export const tabs = (items, activo, etiqueta) => html`<div class="tabs" role="tablist" aria-label="${etiqueta}" style="--n:${items.length};--i:${items.findIndex((x) => x[0] === activo)}"><span class="ind"></span>${items.map(([id, x]) => html`<button type="button" role="tab" data-tab="${id}" aria-selected="${String(id === activo)}">${x}</button>`)}</div>`;
export function usarTabs(el, alCambiar) {
  const c = $('.tabs', el);
  alTocar(c, '[data-tab]', (b) => { $$('[data-tab]', c).forEach((x, i) => { x.setAttribute('aria-selected', x === b); if (x === b) c.style.setProperty('--i', i); }); alCambiar(b.dataset.tab); });
  c.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const bs = $$('[data-tab]', c); const n = bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length]; n.focus(); n.click(); });
}

// ---------- Formularios ----------
export const campo = (id, etiqueta, { tipo = 'text', valor = '', ayuda = '', pista = '', max = 120, modo = '', auto = 'off', opcional, area } = {}) => html`<div class="campo" data-campo="${id}">
  <label for="c-${id}">${etiqueta}${opcional && html` <span class="gris" style="font-weight:400">· ${t('Opcional')}</span>`}</label>
  ${area ? html`<textarea id="c-${id}" name="${id}" maxlength="${max}" placeholder="${pista}">${valor}</textarea>` : html`<input id="c-${id}" name="${id}" type="${tipo}" value="${valor}" maxlength="${max}" placeholder="${pista}" autocomplete="${auto}" ${modo && crudo(`inputmode="${modo}"`)}>`}
  ${ayuda && html`<span class="ayuda">${ayuda}</span>`}</div>`;
// Muestra el error junto a su campo; si no tiene campo en pantalla, en un aviso.
export function mostrarError(el, e) {
  $$('.campo.mal', el).forEach((c) => { c.classList.remove('mal'); $('.error', c)?.remove(); $('[aria-invalid]', c)?.removeAttribute('aria-invalid'); });
  if (!e) return;
  const c = e.campo && $(`[data-campo="${e.campo}"]`, el);
  if (!c) return toast(e.message, true);
  c.classList.add('mal');
  c.insertAdjacentHTML('beforeend', html`<div class="error" role="alert">${ic('alto')}<span>${e.message}</span></div>`.s);
  const i = $('input,textarea,select', c); i?.setAttribute('aria-invalid', 'true'); i?.focus({ preventScroll: true });
  c.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
export const opciones = (nombre, ops, sel, varias) => html`<div class="ops" data-ops="${nombre}" ${varias && crudo('data-varias')} role="group">${ops.map(([v, x]) => html`<button type="button" class="op" data-v="${v}" aria-pressed="${String([].concat(sel ?? []).includes(v))}">${x}</button>`)}</div>`;
export function usarOpciones(el, alCambiar = () => {}) {
  alTocar(el, '[data-ops] .op', (b) => {
    const g = b.closest('[data-ops]');
    if ('varias' in g.dataset) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    else $$('.op', g).forEach((x) => x.setAttribute('aria-pressed', x === b));
    alCambiar(g.dataset.ops, elegidas(el, g.dataset.ops));
  });
}
export const elegidas = (el, n) => { const g = $(`[data-ops="${n}"]`, el); const v = $$('[aria-pressed=true]', g).map((x) => x.dataset.v); return 'varias' in g.dataset ? v : v[0]; };
// Evita envíos dobles y muestra el error en su lugar.
export async function enviar(boton, el, fn) {
  if (boton.disabled) return;
  boton.disabled = true; boton.setAttribute('aria-busy', 'true'); mostrarError(el, null);
  try { await fn(); } catch (e) { if (!e.estado && !e.sinRed && !e.campo) console.error(e); mostrarError(el, e); } finally { boton.disabled = false; boton.removeAttribute('aria-busy'); }
}
export const precioEscrito = (s) => { const n = Number(String(s).replace(/\D/g, '')); return n || null; };
export function usarPrecio(input) { const f = () => { const n = precioEscrito(input.value); input.value = n ? n.toLocaleString('es-CO') : ''; }; input.addEventListener('input', f); f(); }

export function toast(texto, mal) {
  const c = $('#avisos'); const d = document.createElement('div');
  d.className = `toast ${mal ? 'mal' : ''}`; d.innerHTML = html`${ic(mal ? 'alto' : 'check')}<span>${texto}</span>`.s;
  c.append(d); setTimeout(() => d.remove(), mal ? 6000 : 3800);
}
export function dialogo(contenido, { clase = '', titulo = '' } = {}) {
  const d = document.createElement('dialog'); d.className = clase; d.setAttribute('aria-label', titulo);
  d.innerHTML = html`<div class="int">${contenido}</div>`.s; document.body.append(d);
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(e.target.closest('[data-cerrar]')?.dataset.cerrar || ''); });
  d.showModal(); return d;
}
export const confirmar = (titulo, texto, si, peligro) => new Promise((ok) => {
  const d = dialogo(html`<h2>${titulo}</h2><p>${texto}</p><div class="dos"><button class="btn claro" data-cerrar="no">${t('Volver')}</button><button class="btn ${peligro ? 'rep' : ''}" data-cerrar="si">${si}</button></div>`, { titulo });
  d.addEventListener('close', () => ok(d.returnValue === 'si'));
});
// Lee la instrucción en voz alta para quien prefiere escuchar.
export const escuchar = (texto) => 'speechSynthesis' in window && html`<button type="button" class="btn sec chico" style="justify-self:start" data-escuchar="${texto}">${ic('voz')}${t('Escuchar')}</button>`;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-escuchar]'); if (!b) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(b.dataset.escuchar); u.lang = 'es-CO'; u.rate = 0.95; speechSynthesis.speak(u); });

export async function compartir(titulo, url) {
  try { if (navigator.share) await navigator.share({ title: titulo, url }); else { await navigator.clipboard.writeText(url); toast(t('Enlace copiado')); } } catch (e) { if (e.name !== 'AbortError') toast(url); }
}
// Reduce la foto en el celular antes de subirla; al redibujarla también se pierde la ubicación guardada en ella.
export async function reducirFoto(archivo, max = 1280) {
  let bmp; try { bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch { throw Object.assign(new Error(t('No pudimos leer esa foto. Prueba con otra.')), { campo: 'foto' }); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = (tipo) => new Promise((ok) => c.toBlob(ok, tipo, 0.8)); const w = await blob('image/webp');
  return w?.type === 'image/webp' ? w : blob('image/jpeg'); // Safari no genera WebP
}

export const tarjetaNegocio = (n) => html`<a class="neg" href="#/negocio-ver/${n.id}"><div class="ft">${foto(n.foto, n.categoria, { ancho: '(max-width:560px) 92vw, 270px' })}<span class="blanco">${cop(n.producto.precio_cop)} COP</span><span class="osc">${ic('pin', 'p')}${n.distancia}</span></div>
  <div class="tx"><span class="peq fuerte verde">${t(estado.catalogo.categorias[n.categoria])}${n.resenas.promedio && html` · ★ ${n.resenas.promedio.toLocaleString('es-CO')}`}</span><h3 class="titulo">${n.nombre}</h3><span class="gris peq">${n.producto.nombre} · ${n.barrio}</span><div class="fila envuelve" style="gap:8px">${chipPrecio(n.producto.precio, n.resenas.pago_justo)}${chipFormal(n.formalizacion)}</div></div></a>`;

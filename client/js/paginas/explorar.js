import { html, crudo, $, $$, t, GET, POST, estado, local, origen, lugar, cop, usd, hora, fecha, hoy, cuando, caminando, personas, misReservas, alTocar } from '../nucleo.js';
import { ic, foto, cabecera, cabMarca, chipPrecio, chipReserva, tabs, usarTabs, tarjetaNegocio, vacio, aviso, dialogo, opciones, usarOpciones, elegidas, compartir, toast, logo } from '../ui.js';
import { crearMapaRuta, botonReintentar } from './mapa.js';

export const feed = async (extra = {}) => { const d = await POST('/feed', { ...origen(), ...extra }); d.items.forEach((n) => { n.distancia = caminando(n.minutos, n.metros); }); return d; };
export const esFavorito = (id) => local.leer('favoritos', []).includes(id);
export function alternarFavorito(id, boton) {
  const f = local.leer('favoritos', []); const si = !f.includes(id);
  local.poner('favoritos', si ? [id, ...f] : f.filter((x) => x !== id)); boton.setAttribute('aria-pressed', si); toast(si ? t('Guardado en Favoritos') : t('Quitado de Favoritos'));
}
const enlaceNegocio = (id) => `${location.origin}/#/negocio-ver/${id}`;

const CONSEJOS = [['Cada negocio publica un solo precio.', 'Si te cobran otro, repórtalo desde la ficha. Te tomará un minuto.'], ['Aquí nadie paga por aparecer primero.', 'El orden depende solo de qué tan cerca estás.'], ['Tu calificación es ciega.', 'Se publica cuando ambos califican o pasan 7 días.']];
const consejo = (i) => html`<article class="pt consejo"><img src="/img/mascota-medio.webp" alt="" width="200" height="207" loading="lazy"><span class="fuerte verde peq">${t('Consejo')}</span><h2>${t(CONSEJOS[i % 3][0])}</h2><p class="gris">${t(CONSEJOS[i % 3][1])}</p><span class="gris peq">${t('Desliza para seguir')}</span></article>`;
const tarjetaPT = (n, ya) => html`<article class="pt" data-pt="${n.id}"><div class="media">${n.video ? html`<video class="foto" src="/${n.video}" muted loop playsinline preload="none"></video>` : foto(n.foto, n.categoria, { ya, ancho: '(max-width:560px) 100vw, 560px' })}</div>
  <a class="abre" href="#/negocio-ver/${n.id}" aria-label="${t('Ver {n}', { n: n.nombre })}"></a>
  <div class="arriba"><span class="sello">${n.es_demo ? t('Foto ilustrativa') : n.barrio}</span>${n.video && html`<span class="sello">${t('Sin sonido')}</span>`}</div>
  <div class="info"><span class="osc">${ic('pin', 'p')}${n.distancia}</span>${chipPrecio(n.producto.precio, n.resenas.pago_justo)}<h2>${n.nombre}</h2><span>${n.subtitulo} · ${n.barrio}</span>
    ${n.resenas.total ? html`<span class="fuerte">★ ${n.resenas.promedio.toLocaleString('es-CO')} · ${t(n.resenas.total === 1 ? '1 reseña' : '{n} reseñas', { n: n.resenas.total })}</span>` : html`<span class="fuerte">${t('Nuevo en TURitmo')}</span>`}
    <span class="fuerte">${n.abierto ? `● ${t('Abierto')} · ${t('cierra')} ${hora(n.horario.cierra)}` : `○ ${t('Cerrado')} · ${t('abre')} ${hora(n.horario.abre)}`}</span>
    <span class="fila envuelve" style="gap:4px 10px"><span class="precio">${cop(n.producto.precio_cop)}</span><span>${n.producto.nombre}</span></span></div>
  <div class="lado"><button data-fav="${n.id}" data-rebote aria-pressed="${String(esFavorito(n.id))}"><i>${ic('corazon')}</i>${t('Guardar')}</button><button data-comp="${n.id}" data-nombre="${n.nombre}"><i>${ic('compartir')}</i>${t('Compartir')}</button></div></article>`;

// Al volver de una ficha, el feed sigue en la tarjeta donde iba (si no cambió el punto de partida).
const visto = { i: 0, de: '' };
const cargar = (v) => {
  if (v !== 'descubrir') return Promise.all([GET('/rutas'), GET('/eventos')]);
  const de = JSON.stringify(origen()); if (visto.de !== de) Object.assign(visto, { i: 0, de });
  return feed({ limite: Math.min(60, visto.i + 8) });
};
export async function explorar({ q }) {
  const cual = q.get('v') === 'descubrir' ? 'descubrir' : 'parati';
  const primera = await cargar(cual);
  return { titulo: t('Explorar'), html: html`<div data-ex>${cabMarca()}<div class="ex-tabs">${tabs([['parati', t('Para ti')], ['descubrir', t('Descubrir')]], cual, t('Explorar'))}</div><div data-cont></div></div>`,
    montar(el) {
      const cont = $('[data-cont]', el); let obs = null, turno = 0;
      const poner = async (v, datos) => {
        const mio = ++turno; obs?.disconnect(); obs = null; history.replaceState(null, '', v === 'descubrir' ? '#/explorar?v=descubrir' : '#/explorar');
        try {
          datos ||= await cargar(v); if (mio !== turno) return;
          $('[data-ex]', el).classList.toggle('inmersivo', v === 'descubrir'); window.scrollTo(0, 0);
          if (v === 'descubrir') obs = descubrir(cont, datos); else await paraTi(cont, datos);
        } catch (e) { if (mio === turno) cont.innerHTML = html`<div class="pag">${vacio(t('No pudimos cargar'), e.message)}</div>`.s; }
      };
      usarTabs(el, (v) => poner(v)); poner(cual, primera);
      return () => obs?.disconnect();
    } };
}

// Pestaña «Descubrir»: feed vertical, un negocio por pantalla.
function descubrir(cont, datos) {
  let puestas = 0, cursor = datos.cursor, cargando = false;
  const armar = (items) => items.map((n) => { puestas++; return html`${tarjetaPT(n, puestas < 2)}${puestas % 8 === 4 && consejo(Math.floor(puestas / 8))}`; });
  cont.innerHTML = html`<div class="feed" data-feed tabindex="0" aria-label="${t('Negocios cerca, del más cercano al más lejano')}">${armar(datos.items)}<div data-fin class="centro"></div></div>`.s;
  const lista = $('[data-feed]', cont), fin = $('[data-fin]', cont);
  const obs = new IntersectionObserver((es) => es.forEach((e) => {
    e.target.classList.toggle('vista', e.isIntersecting);
    const v = $('video', e.target); if (v) e.isIntersecting ? v.play().catch(() => {}) : v.pause();
  }), { root: lista, threshold: 0.2 });
  const mirar = () => $$('[data-pt]:not([data-ok])', lista).forEach((x) => { x.dataset.ok = 1; obs.observe(x); });
  // Pide más cuando faltan dos tarjetas, para que deslizar no se detenga.
  async function mas() {
    if (cargando || visto.i < lista.childElementCount - 4) return;
    cargando = true;
    if (cursor == null) { fin.innerHTML = html`<p>${t('Viste todo lo que hay cerca.')}</p><a class="enlace" href="#/mapa">${t('Ver en el mapa')}</a>`.s; return; }
    try { const d = await feed({ limite: 8, cursor }); cursor = d.cursor; fin.insertAdjacentHTML('beforebegin', armar(d.items).map(String).join('')); mirar(); } catch (e) { toast(e.message, true); }
    cargando = false;
  }
  mirar();
  lista.scrollTop = visto.i * lista.clientHeight;
  lista.onscroll = () => { if (lista.clientHeight) { visto.i = Math.round(lista.scrollTop / lista.clientHeight); mas(); } };
  mas();
  alTocar(lista, '[data-fav]', (b) => alternarFavorito(Number(b.dataset.fav), b));
  alTocar(lista, '[data-comp]', (b) => compartir(b.dataset.nombre, enlaceNegocio(b.dataset.comp)));
  return obs;
}

let filtros = {}; // se conservan mientras la app está abierta
const PRECIOS = { a: [0, 20000], b: [20000, 50000], c: [50000, 0] };
const contarFiltros = () => ['max_min', 'precio', 'abierto', 'reservas', 'formal'].filter((k) => filtros[k]).length;
const paraApi = (f) => ({ categoria: f.categoria, q: f.q, max_min: Number(f.max_min) || 0, precio_min: PRECIOS[f.precio]?.[0], precio_max: PRECIOS[f.precio]?.[1], abierto: f.abierto, reservas: f.reservas, formal: f.formal });

// Pestaña «Para ti»: buscador, categorías y recomendaciones.
async function paraTi(cont, [rs, es]) {
  const cats = [['', t('Todo'), 'todo'], ...Object.entries(estado.catalogo.categorias).map(([k, v]) => [k, t(v), k])];
  cont.innerHTML = html`<div class="pag" style="padding-top:0"><div class="buscador">${ic('buscar')}<label class="sr" for="q">${t('Buscar')}</label><input id="q" type="search" enterkeyhint="search" placeholder="${t('Buscar cerca de {l}', { l: lugar() })}" value="${filtros.q || ''}"><button class="filtro" data-filtros aria-label="${t('Filtros')}"></button></div>
    <div class="carril cats">${cats.map(([k, v, i]) => html`<button data-cat="${k}" aria-pressed="${String((filtros.categoria || '') === k)}"><i>${ic(i)}</i>${v}</button>`)}</div>
    <a class="enlace" style="justify-content:flex-start" href="#/barrio">${ic('pin', 'p')}${t('Cerca de {l} · cambiar', { l: lugar() })}</a><div data-res class="pila g"></div></div>`.s;
  const res = $('[data-res]', cont); let pedido = 0;
  const pintar = async () => {
    const mio = ++pedido; const n = contarFiltros();
    $('[data-filtros]', cont).innerHTML = html`${ic('filtro')}${n > 0 && html`<b>${n}</b>`}`.s;
    const d = await feed({ ...paraApi(filtros), limite: 60 }); if (mio !== pedido) return;
    const activo = filtros.q || filtros.categoria || n;
    if (!d.total) { res.innerHTML = vacio(t('No encontramos nada así'), t('Prueba con otra palabra o quita filtros.'), html`<button class="btn" data-limpiar>${t('Limpiar')}</button>`).s; return; }
    if (activo) { res.innerHTML = html`<p class="gris" role="status">${t('{n} lugares, del más cercano al más lejano', { n: d.total })}</p><div class="rejilla" data-escalon>${d.items.map(tarjetaNegocio)}</div>`.s; return; }
    const queridos = d.items.filter((x) => x.resenas.total >= 2).slice(0, 8); // orden: distancia
    const de = (cat, titulo) => { const xs = d.items.filter((x) => x.categoria === cat); return xs.length > 0 && html`<section class="pila m"><div class="fila entre"><h2>${titulo}</h2><button class="enlace" data-ir-cat="${cat}">${t('Ver los {n}', { n: xs.length })}</button></div><div class="rejilla">${xs.slice(0, 2).map(tarjetaNegocio)}</div></section>`; };
    res.innerHTML = html`<section class="pila m"><div><h2>${t('Recomendados cerca de ti')}</h2><p class="gris peq">${t('Con visitas verificadas, por cercanía')}</p></div><div class="carril" data-escalon>${queridos.map((x) => html`<a class="pop" href="#/negocio-ver/${x.id}"><div class="media">${foto(x.foto, x.categoria, { ancho: '156px' })}</div><span class="blanco nota">★ ${x.resenas.promedio.toLocaleString('es-CO')}</span><span class="tx"><b>${x.nombre}</b><span class="peq">${x.distancia} · ${t(x.resenas.total === 1 ? '1 reseña' : '{n} reseñas', { n: x.resenas.total })}</span></span></a>`)}</div></section>
      <section class="pila m"><div class="fila entre"><h2>${t('Rutas a pie')}</h2><a class="enlace" href="#/rutas">${t('Ver todas')}</a></div><div class="carril">${rs.map((r) => tarjetaRuta(r))}</div></section>
      ${de('comida', t('Comida cerca'))}${de('guias', t('Guías cerca'))}
      <section class="pila m"><div class="fila entre"><h2>${t('Eventos cerca')}</h2><a class="enlace" href="#/eventos">${t('Ver todos')}</a></div>${es.slice(0, 1).map(tarjetaEvento)}</section>
      ${de('artesania', t('Artesanía cerca'))}${de('lanchas', t('Lanchas cerca'))}`.s;
  };
  const seguro = () => pintar().catch((e) => toast(e.message, true));
  let espera; $('#q', cont).oninput = (e) => { clearTimeout(espera); espera = setTimeout(() => { filtros.q = e.target.value.trim(); seguro(); }, 280); };
  const categoria = (k) => { filtros.categoria = k; $$('[data-cat]', cont).forEach((x) => x.setAttribute('aria-pressed', x.dataset.cat === k)); seguro(); };
  alTocar(cont, '[data-cat]', (b) => categoria(b.dataset.cat));
  alTocar(cont, '[data-ir-cat]', (b) => { categoria(b.dataset.irCat); window.scrollTo({ top: 0 }); });
  alTocar(cont, '[data-limpiar]', () => { filtros = {}; $('#q', cont).value = ''; categoria(''); });
  alTocar(cont, '[data-filtros]', () => abrirFiltros(seguro));
  usarAvisame(cont);
  await pintar();
}

function abrirFiltros(listo) {
  const si = (k) => (filtros[k] ? [k] : []);
  const d = dialogo(html`<div class="fila entre"><h2>${t('Filtros')}</h2><button class="ico-btn" data-cerrar aria-label="${t('Cerrar')}">${ic('cerrar')}</button></div>
    <div class="pila"><span class="etq">${t('Distancia a pie')}</span>${opciones('max_min', [['', t('Todas')], ['5', t('Hasta 5 min')], ['15', t('Hasta 15 min')], ['30', t('Hasta 30 min')]], filtros.max_min || '')}</div>
    <div class="pila"><span class="etq">${t('Precio')}</span>${opciones('precio', [['', t('Todos')], ['a', t('Hasta $20.000')], ['b', t('$20.000 a $50.000')], ['c', t('Más de $50.000')]], filtros.precio || '')}</div>
    <div class="pila"><span class="etq">${t('Mostrar')}</span>${opciones('ver', [['abierto', t('Abierto ahora')], ['reservas', t('Con reservas')], ['formal', t('Formal')]], [...si('abierto'), ...si('reservas'), ...si('formal')], true)}</div>
    <p class="gris peq">${t('El orden sigue siendo por distancia.')}</p><div class="dos"><button class="btn sec" data-borrar>${t('Limpiar')}</button><button class="btn" data-aplicar>${t('Ver lugares')}</button></div>`, { clase: 'hoja', titulo: t('Filtros') });
  const leer = () => { const ver = elegidas(d, 'ver'); return { max_min: elegidas(d, 'max_min'), precio: elegidas(d, 'precio'), abierto: ver.includes('abierto'), reservas: ver.includes('reservas'), formal: ver.includes('formal') }; };
  const contar = async () => { try { const { total } = await feed({ ...paraApi({ ...filtros, ...leer() }), limite: 1 }); $('[data-aplicar]', d).textContent = t('Ver {n} lugares', { n: total }); } catch { /* el botón conserva su texto */ } };
  usarOpciones(d, contar); contar();
  $('[data-borrar]', d).onclick = () => { filtros = { q: filtros.q, categoria: filtros.categoria }; d.close(); listo(); };
  $('[data-aplicar]', d).onclick = () => { filtros = { ...filtros, ...leer() }; d.close(); listo(); };
}

// ---------- Rutas ----------
const tarjetaRuta = (r, todo) => html`<a class="ruta-t ${todo ? 'todo' : ''}" href="#/ruta/${r.id}"><div class="media">${foto(r.foto, 'otros', { ancho: '(max-width:560px) 92vw, 528px' })}</div><div class="tx"><span class="fila envuelve" style="gap:6px"><span class="blanco">${t('{n} paradas', { n: r.paradas.length })}</span><span class="blanco">${ic('ruta', 'p')}${t('{n} min a pie', { n: r.minutos })}</span></span><b class="titulo" style="font-size:1.25rem">${r.nombre}</b>${todo && html`<span>${r.descripcion}</span>`}</div></a>`;
export async function rutas() {
  const rs = await GET('/rutas');
  return { titulo: t('Rutas a pie'), html: html`${cabecera(t('Rutas a pie'))}<div class="pag" data-escalon>${rs.map((r) => tarjetaRuta(r, true))}<section class="tarj arena pila"><h3>${t('Cómo armamos las rutas')}</h3><p>${t('Las paradas siguen el recorrido a pie. Entran todos los negocios activos del tramo y nadie paga por estar.')}</p></section></div>` };
}
export async function ruta({ params }) {
  const r = await GET(`/rutas/${params.id}`);
  return { titulo: r.nombre, html: html`${cabecera(r.nombre, { accion: html`<button class="ico-btn" data-comp aria-label="${t('Compartir')}">${ic('compartir')}</button>` })}<div class="pag">
    <div class="mapa-ruta" data-mapa role="img" aria-label="${t('Mapa del recorrido')}"></div><div class="fila envuelve" style="gap:8px"><span class="est ok">${ic('ruta', 'p')}${t('{n} min a pie', { n: r.minutos })}</span><span class="est nada">${(r.metros / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km</span><span class="est nada">${t('{n} paradas', { n: r.paradas.length })}</span></div>
    <p>${r.descripcion}</p>${!r.por_calles && aviso(t('El mapa muestra una línea directa: el servicio de calles no respondió.'))}
    <ol class="pila" data-escalon>${r.paradas.map((p, i) => html`<li class="pila">${i > 0 && html`<span class="gris peq" style="padding-left:24px">↓ ${t('{n} min a pie', { n: p.tramo_min })}</span>`}<a class="tarj fila" href="#/negocio-ver/${p.id}"><span class="pin num" style="flex:none;width:40px;height:40px">${i + 1}</span><span class="crece"><b>${p.nombre}</b><br><span class="gris peq">${p.producto.nombre} · ${cop(p.producto.precio_cop)}</span></span>${ic('sigue')}</a></li>`)}</ol>
    ${aviso(t('Orden por recorrido a pie, nunca por calificación. Nadie paga por estar.'))}</div>`,
  montar(el) { $('[data-comp]', el).onclick = () => compartir(r.nombre, location.href); let m; crearMapaRuta($('[data-mapa]', el), r.linea, r.paradas.map((p) => p.punto)).then((x) => { m = x; }).catch((e) => { console.error(e); $('[data-mapa]', el).innerHTML = html`<div class="centro"><p>${t('El mapa no cargó. La lista de paradas sigue abajo.')}</p>${botonReintentar()}</div>`.s; }); return () => m?.remove(); } };
}

// ---------- Eventos ----------
const avisados = () => local.leer('eventos', []);
const tarjetaEvento = (e) => html`<article class="tarj pila m"><span class="est ${e.fecha === hoy() ? 'ok' : 'pend'}">${ic('calendario', 'p')}${e.fecha === hoy() ? t('Hoy') : fecha(e.fecha)} · ${hora(e.hora)}</span><h3 class="titulo" style="font-size:1.25rem">${e.nombre}</h3><p class="gris">${e.lugar}</p><div class="fila"><span class="fila" style="gap:0">${e.participan.slice(0, 4).map((n) => html`<span class="logo" style="width:36px;height:36px;font-size:.75rem;border-width:2px;margin-right:-8px">${n.nombre.slice(0, 2).toUpperCase()}</span>`)}</span><span class="peq" style="margin-left:8px">${t('{n} negocios cerca participan', { n: e.participan.length })}</span></div><button class="btn sec chico" data-avisame="${e.id}" aria-pressed="${String(avisados().includes(e.id))}">${ic('campana', 'p')}<span>${avisados().includes(e.id) ? t('Te avisaremos ese día') : t('Avísame ese día')}</span></button></article>`;
function usarAvisame(el) { alTocar(el, '[data-avisame]', (b) => { const id = Number(b.dataset.avisame); const si = !avisados().includes(id); local.poner('eventos', si ? [...avisados(), id] : avisados().filter((x) => x !== id)); b.setAttribute('aria-pressed', si); $('span', b).textContent = si ? t('Te avisaremos ese día') : t('Avísame ese día'); if (si) toast(t('Lo verás en Notificaciones al abrir la app ese día.')); }); }
export async function eventos() { const es = await GET('/eventos'); return { titulo: t('Eventos cerca'), html: html`${cabecera(t('Eventos cerca'))}<div class="pag" data-escalon>${es.length ? es.map(tarjetaEvento) : vacio(t('No hay eventos próximos'), t('Vuelve pronto.'))}<p class="gris peq">${t('Eventos de ejemplo para la demostración.')}</p></div>`, montar: usarAvisame }; }

export async function cerca() {
  const d = await feed({ max_min: 5, limite: 20 });
  return { titulo: t('Cerca de ti'), html: html`${cabecera(t('Cerca de ti'))}<div class="pag" data-escalon><h2 style="font-size:1.6rem">${t('{n} lugares a 5 minutos o menos', { n: d.total })}</h2><p>${t('Desde {l}.', { l: lugar() })}</p>${d.items.length ? d.items.map(filaNegocio) : vacio(t('Nada tan cerca'), t('Mira el mapa para ver qué hay un poco más lejos.'), html`<a class="btn" href="#/mapa">${t('Abrir el mapa')}</a>`)}</div>` };
}
export const filaNegocio = (n) => html`<a class="tarj fila" href="#/negocio-ver/${n.id}">${n.foto ? html`<span class="mini">${foto(n.foto, n.categoria, { ancho: '72px' })}</span>` : logo(n)}<span class="crece pila" style="gap:4px"><b>${n.nombre}</b><span class="gris peq">${n.producto.nombre} · ${n.distancia}</span><span><b class="precio">${cop(n.producto.precio_cop)}</b> <span class="gris peq">${usd(n.producto.precio_cop)}</span></span>${chipPrecio(n.producto.precio, n.resenas.pago_justo)}</span>${ic('sigue')}</a>`;

// ---------- Notificaciones ----------
export async function notificaciones() {
  const gestiona = estado.usuario && estado.usuario.rol !== 'turista';
  const [propias, reservas, es] = await Promise.all([estado.usuario ? GET('/notificaciones') : [], gestiona ? [] : POST('/mis-reservas', { tokens: misReservas().map((r) => r.token) }), GET('/eventos')]);
  const deHoy = es.filter((e) => e.fecha === hoy() && avisados().includes(e.id));
  const vivas = reservas.filter((r) => ['pendiente', 'confirmada'].includes(r.estado) || (r.estado === 'completada' && !r.ya_califico));
  const TX = { pendiente: 'Tu reserva está pendiente', confirmada: 'Tu reserva está confirmada', completada: 'Califica tu visita' };
  const nada = !propias.length && !vivas.length && !deHoy.length;
  return { titulo: t('Notificaciones'), html: html`${cabecera(t('Notificaciones'))}<div class="pag" data-escalon>${nada && vacio(t('Todo al día'), t('Aquí verás tus reservas, calificaciones y eventos.'), html`<a class="btn" href="#/explorar">${t('Explorar')}</a>`)}
    ${deHoy.map((e) => html`<a class="tarj nueva fila" href="#/eventos"><span class="redondo">${ic('calendario')}</span><span class="crece"><b>${t('Hoy')}: ${e.nombre}</b><br>${hora(e.hora)} · ${e.lugar}</span></a>`)}
    ${vivas.map((r) => html`<a class="tarj nueva fila" href="#/reserva/${r.id}"><span class="redondo">${ic(r.estado === 'completada' ? 'estrella' : 'calendario')}</span><span class="crece pila" style="gap:4px"><b>${t(TX[r.estado])}</b><span>${r.negocio.nombre} · ${fecha(r.fecha)} · ${hora(r.hora)} · ${personas(r.personas)}</span>${chipReserva(r.estado)}</span></a>`)}
    ${propias.map((n) => html`<a class="tarj fila ${n.leida ? '' : 'nueva'}" href="${crudo(/^#\/[\w/-]*$/.test(n.enlace) ? n.enlace : '#/notificaciones')}"><span class="redondo">${ic('campana')}</span><span class="crece"><b>${n.titulo}</b><br>${n.texto}<br><span class="gris peq">${cuando(n.creado_en)}</span></span></a>`)}</div>`,
  montar() { if (propias.some((n) => !n.leida)) POST('/notificaciones/leidas').then(() => { estado.usuario.sin_leer = 0; }).catch(() => {}); } };
}

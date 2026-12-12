// Arranque, rutas y barra flotante. Cada pantalla se carga solo cuando se abre.
import { $, $$, html, GET, estado, refrescarUsuario, ponerIdioma, t, local, negocioId } from './nucleo.js';
import { ic, esqueleto, vacio } from './ui.js';

const P = (archivo, fn) => () => import(`./paginas/${archivo}.js`).then((m) => m[fn]);
const RUTAS = [
  ['', P('entrada', 'bienvenida')], ['idioma', P('entrada', 'idioma')], ['ubicacion', P('entrada', 'ubicacion')], ['barrio', P('entrada', 'barrio')], ['acceso', P('entrada', 'acceso')], ['crear', P('entrada', 'crear')],
  ['explorar', P('explorar', 'explorar'), 'explorar'], ['notificaciones', P('explorar', 'notificaciones'), 'explorar'], ['rutas', P('explorar', 'rutas'), 'explorar'], ['ruta/:id', P('explorar', 'ruta')], ['eventos', P('explorar', 'eventos'), 'explorar'], ['cerca', P('explorar', 'cerca'), 'explorar'],
  ['negocio-ver/:id', P('ficha', 'ficha')], ['reportar/:id', P('ficha', 'reportar')],
  ['reservar/:id', P('reserva', 'reservar')], ['reserva/:id', P('reserva', 'reserva')], ['calificar/:id', P('reserva', 'calificar')], ['visita', P('reserva', 'visita')], ['verificar', P('reserva', 'verificar')],
  ['mapa', P('mapa', 'mapa'), 'mapa'],
  ['perfil', P('perfil', 'perfil'), 'perfil'], ['configuracion', P('perfil', 'configuracion')], ['creditos', P('perfil', 'creditos')], ['favoritos', P('perfil', 'favoritos'), 'perfil'], ['ayuda', P('perfil', 'ayuda')], ['mis-reservas', P('perfil', 'misReservasPag'), 'perfil'],
  ['registro', P('registro', 'registro')], ['registro-listo', P('registro', 'listo')],
  ['negocio', P('negocio', 'inicio'), 'negocio'], ['negocio/reservas', P('negocio', 'reservas'), 'negocio'], ['negocio/agenda', P('negocio', 'agenda'), 'negocio'], ['negocio/mas', P('negocio', 'mas'), 'negocio'], ['negocio/resenas', P('negocio', 'resenas'), 'negocio'], ['negocio/qr', P('negocio', 'qr'), 'negocio'],
  ['negocio/calificar/:id', P('negocio', 'calificarCliente')], ['negocio/vitrina/:paso', P('vitrina', 'vitrina')], ['negocio/servicio/:id', P('vitrina', 'servicio')],
  ['negocio/formalizacion', P('formalizacion', 'formalizacion'), 'negocio'], ['negocio/formalizacion/:id', P('formalizacion', 'paso')], ['negocio/aliados', P('formalizacion', 'aliados'), 'negocio'],
  ['negocio/proteccion', P('proteccion', 'proteccion'), 'negocio'], ['negocio/apelar/:id', P('proteccion', 'apelar')], ['negocio/amenaza', P('proteccion', 'amenaza')], ['negocio/caso/:id', P('proteccion', 'caso'), 'negocio'],
  ['admin', P('admin', 'cola')], ['admin/caso/:id', P('admin', 'caso')], ['admin/indicadores', P('admin', 'indicadores')],
].map(([r, cargar, nav]) => ({ re: new RegExp(`^${r.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), cargar, nav }));

export const ir = (hash, reemplazar) => { if (reemplazar) { history.replaceState(null, '', hash); pintar(); } else location.hash = hash; };

const nav = $('#nav');
function pintarNav(activo) {
  nav.hidden = !activo;
  $('#app').classList.toggle('con-nav', !!activo);
  if (!activo) return;
  const gestiona = ['emprendedor', 'misionero'].includes(estado.usuario?.rol);
  const items = [gestiona ? ['negocio', '#/negocio', 'negocio', t('Mi negocio')] : ['explorar', '#/explorar', 'buscar', t('Explorar')], ['mapa', '#/mapa', 'mapa', t('Mapa')], ['perfil', '#/perfil', 'perfil', t('Perfil')]];
  const firma = items.map((x) => x[3]).join();
  if (nav.dataset.firma !== firma) {
    nav.innerHTML = html`<span class="burbuja"></span>${items.map(([id, h, i, x]) => html`<a href="${h}" data-id="${id}">${ic(i)}<span>${x}</span></a>`)}`.s; nav.dataset.firma = firma;
  }
  const i = Math.max(0, items.findIndex((x) => x[0] === activo));
  $('.burbuja', nav).style.transform = `translateX(calc((min(528px,100vw - 32px) - 2px)/3*${i}))`;
  $$('a', nav).forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
}
function pintarBanner() {
  const b = estado.usuario?.rol === 'misionero' && estado.negocioActivo;
  $('#banner').innerHTML = b ? html`<div class="actuando">${ic('perfil', 'p')}<span>Actuando como ${b.dueno}</span><button type="button">Salir</button></div>`.s : '';
}
$('#banner').addEventListener('click', (e) => { if (!e.target.closest('button')) return; estado.negocioActivo = null; local.poner('negocioActivo', null); ir('#/negocio'); pintar(); });
$('[data-saltar]').addEventListener('click', (e) => { e.preventDefault(); $('#contenido').focus(); });

let limpiar = null, turno = 0, historial = 0;
export async function pintar() {
  const mio = ++turno;
  const [ruta, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const main = $('#contenido');
  for (const d of $$('dialog')) d.close();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const r = RUTAS.map((x) => ({ ...x, m: x.re.exec(ruta) })).find((x) => x.m);
  const lento = setTimeout(() => { if (mio === turno) main.innerHTML = esqueleto().s; }, 180);
  try {
    if (!r) throw Object.assign(new Error(t('Esta pantalla no existe.')), { estado: 404 });
    if (ruta.startsWith('negocio') && !ruta.startsWith('negocio-ver') && ruta !== 'negocio' && !negocioId()) return ir('#/negocio', true);
    const pagina = await (await r.cargar())({ params: r.m.groups || {}, q: new URLSearchParams(consulta) });
    if (mio !== turno) return;
    clearTimeout(lento);
    if (!pagina) return; // la pantalla redirigió
    limpiar?.(); limpiar = null;
    $('#app').className = [pagina.ancho && 'ancho', pagina.pie && 'con-pie'].filter(Boolean).join(' ');
    pintarNav(r.nav); pintarBanner();
    // Contenedor nuevo por pantalla: sus manejadores de clic mueren con él.
    const caja = document.createElement('div'); caja.style.display = 'contents'; caja.innerHTML = pagina.html.s; main.replaceChildren(caja);
    document.title = `${pagina.titulo ? `${pagina.titulo} · ` : ''}TURitmo`;
    window.scrollTo(0, 0);
    if (historial++) main.focus({ preventScroll: true });
    limpiar = pagina.montar?.(caja) || null;
  } catch (e) {
    clearTimeout(lento);
    if (mio !== turno) return;
    if (e.estado === 401) return ir('#/acceso', true);
    if (!e.estado && !e.sinRed) console.error(e);
    limpiar?.(); limpiar = null; pintarNav(r?.nav || 'explorar'); document.title = 'TURitmo';
    main.innerHTML = html`<div class="pag">${vacio(e.sinRed ? t('Sin conexión') : t('No pudimos abrir esto'), e.message, html`<button class="btn" data-reintentar>${t('Reintentar')}</button><a class="enlace" href="#/explorar">${t('Ir a Explorar')}</a>`)}</div>`.s;
    $('[data-reintentar]', main).onclick = pintar;
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-atras]'); if (!a) return;
  e.preventDefault(); if (historial > 1) history.back(); else ir('#/explorar');
});
window.addEventListener('hashchange', pintar);

(async () => {
  if (estado.idioma !== 'es') await ponerIdioma(estado.idioma).catch(() => {});
  try { [estado.catalogo] = await Promise.all([GET('/catalogo'), refrescarUsuario()]); local.poner('catalogo', estado.catalogo); } catch { estado.catalogo = local.leer('catalogo', { tipos: {}, categorias: {}, tipos_producto: {}, unidades: {}, barrios: [] }); }
  if (!location.hash && (local.leer('visto', false) || estado.usuario)) history.replaceState(null, '', estado.usuario && estado.usuario.rol !== 'turista' ? (estado.usuario.rol === 'admin' ? '#/admin' : '#/negocio') : '#/explorar');
  await pintar();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  import('./cercania.js').then((m) => m.vigilar());
})();

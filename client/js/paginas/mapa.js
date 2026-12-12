// Mapa 3D con MapLibre y teselas de OpenFreeMap (sin API key), pintado con los colores de la marca.
import { html, $, $$, t, POST, estado, coords, lugar, pedirUbicacion, alTocar, local } from '../nucleo.js';
import { ic, foto, toast, vacio } from '../ui.js';
import { feed, filaNegocio } from './explorar.js';

let cargado;
// Con límite de tiempo y un segundo intento: una petición colgada no puede dejar el mapa en blanco para siempre.
const pedirEstilo = () => fetch('https://tiles.openfreemap.org/styles/liberty', { signal: AbortSignal.timeout(6000) }).then((r) => { if (!r.ok) throw new Error('estilo'); return r.json(); });
function maplibre() {
  return (cargado ||= (async () => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/vendor/maplibre/maplibre-gl.css'; document.head.append(css);
    const m = await import('/vendor/maplibre/maplibre-gl.mjs');
    m.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');
    return { m, estilo: pintarMarca(await pedirEstilo().catch(pedirEstilo)) };
  })().catch((e) => { cargado = null; throw e; }));
}
function pintarMarca(s) {
  s.layers = s.layers.filter((l) => !/^(poi_r|highway-shield|road_shield|natural_earth|road_one_way)/.test(l.id));
  const color = (re, prop, c) => s.layers.forEach((l) => { if (re.test(l.id)) l.paint = { ...l.paint, [prop]: c }; });
  color(/^background$/, 'background-color', '#F4EBD9'); color(/^water$/, 'fill-color', '#AFCBD0'); color(/^waterway_(river|other|tunnel)/, 'line-color', '#AFCBD0');
  color(/^landuse_residential$/, 'fill-color', '#F1E8D5'); color(/^(landcover_(wood|grass)|park)$/, 'fill-color', '#CFE3C4'); color(/^landcover_sand$/, 'fill-color', '#F7E6B8'); color(/^landuse_(school|hospital|pitch|track)$/, 'fill-color', '#EADFC6');
  color(/_casing$/, 'line-color', '#E0D2B6'); color(/^(road|bridge|tunnel)_(minor|street|service_track|path_pedestrian|link|secondary_tertiary|trunk_primary|motorway|motorway_link)$/, 'line-color', '#FFFCF6');
  color(/^building$/, 'fill-color', '#E7DCC6'); color(/^building-3d$/, 'fill-extrusion-color', '#EAD9B8'); color(/^building-3d$/, 'fill-extrusion-opacity', 0.82);
  color(/^(label_|airport|highway-name)/, 'text-color', '#4B443A'); color(/^(label_|airport|highway-name)/, 'text-halo-color', '#FFFCF6'); color(/^water_name/, 'text-color', '#2E6A78');
  return s;
}
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const botonReintentar = () => html`<button class="btn" data-otra-vez>${t('Reintentar')}</button>`;
// Vuelve a montar la pantalla actual.
export const alReintentar = (el) => alTocar(el, '[data-otra-vez]', () => window.dispatchEvent(new HashChangeEvent('hashchange')));
async function nuevoMapa(el, opciones, reintentar = true) {
  const aviso = document.createElement('div'); aviso.className = 'mapa-aviso'; aviso.setAttribute('role', 'status'); aviso.textContent = t('Cargando el mapa…'); el.append(aviso);
  if (reintentar) alReintentar(el);
  const { m, estilo } = await maplibre();
  if (!el.isConnected) throw new Error('la pantalla ya cambió');
  const mapa = new m.Map({ container: el, style: structuredClone(estilo), locale: { 'CooperativeGesturesHandler.MobileHelpText': t('Usa dos dedos para mover el mapa'), 'CooperativeGesturesHandler.WindowsHelpText': t('Usa Ctrl y la rueda para acercar el mapa'), 'CooperativeGesturesHandler.MacHelpText': t('Usa ⌘ y la rueda para acercar el mapa') }, attributionControl: { compact: false }, maxPitch: 65, minZoom: 10, maxZoom: 19, maxBounds: [[-76.1, 9.9], [-75.2, 10.9]], ...opciones });
  mapa.once('style.load', () => { mapa.estiloListo = true; }); // isStyleLoaded() vuelve a ser falso mientras bajan teselas
  // El aviso se quita cuando llega el primer trozo real del mapa, no cuando arranca el motor.
  const tarda = setTimeout(() => { aviso.innerHTML = html`<p>${t('El mapa está tardando. Revisa tu conexión.')}</p>${reintentar && botonReintentar()}`.s; }, 10000);
  const llego = (e) => { if (e.sourceId !== 'openmaptiles' || e.tile?.state !== 'loaded') return; clearTimeout(tarda); aviso.remove(); mapa.off('sourcedata', llego); };
  mapa.on('sourcedata', llego); mapa.on('remove', () => clearTimeout(tarda));
  return { m, mapa };
}
const limites = (m, linea) => linea.reduce((b, c) => b.extend(c), new m.LngLatBounds(linea[0], linea[0]));
// Dibuja la ruta y la hace avanzar como si alguien caminara.
function dibujarRuta(mapa, linea) {
  const dato = (n) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linea.slice(0, Math.max(2, n)) } });
  const poner = () => {
    if (mapa.getSource('ruta')) mapa.getSource('ruta').setData(dato(2));
    else {
      mapa.addSource('ruta', { type: 'geojson', data: dato(2) });
      const antes = mapa.getStyle().layers.find((l) => l.type === 'symbol')?.id;
      mapa.addLayer({ id: 'ruta-borde', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFCF6', 'line-width': 11 } }, antes);
      mapa.addLayer({ id: 'ruta', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2F7A3C', 'line-width': 6 } }, antes);
    }
    const ini = performance.now(), dur = quieto() ? 1 : 1400;
    const paso = (a) => { const k = Math.min(1, (a - ini) / dur); if (!mapa._removed) mapa.getSource('ruta')?.setData(dato(Math.ceil(linea.length * k))); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  };
  mapa.estiloListo ? poner() : mapa.once('style.load', poner);
}
export async function crearMapaRuta(el, linea, puntos) {
  const { m, mapa } = await nuevoMapa(el, { center: linea[0], zoom: 14, cooperativeGestures: true });
  puntos.forEach((p, i) => { const d = document.createElement('div'); d.className = 'pin num'; d.style.cssText = 'width:34px;height:34px'; d.textContent = i + 1; new m.Marker({ element: d }).setLngLat([p.lng, p.lat]).addTo(mapa); });
  mapa.fitBounds(limites(m, linea), { padding: 44, pitch: 35, duration: 0 });
  dibujarRuta(mapa, linea);
  return mapa;
}

// Ubicación de un negocio en su ficha: un pin con su foto por cada punto fijo de atención.
export async function crearMapaLugar(el, puntos, pin) {
  const { m, mapa } = await nuevoMapa(el, { center: [puntos[0].lng, puntos[0].lat], zoom: 16, pitch: 45, cooperativeGestures: true });
  puntos.forEach((p) => { const d = document.createElement('div'); d.className = 'pin act'; d.style.cursor = 'default'; d.innerHTML = pin.s; new m.Marker({ element: d }).setLngLat([p.lng, p.lat]).addTo(mapa); });
  if (puntos.length > 1) mapa.fitBounds(limites(m, puntos.map((p) => [p.lng, p.lat])), { padding: 50, maxZoom: 16, duration: 0 });
  return mapa;
}

// Selector de punto para el registro: el pin queda fijo en el centro y se mueve el mapa.
export async function elegirPunto(el, centro, alMover) {
  const { mapa } = await nuevoMapa(el, { center: [centro.lng, centro.lat], zoom: 15.5 }, false);
  mapa.on('moveend', () => { const c = mapa.getCenter(); alMover({ lat: c.lat, lng: c.lng }); });
  return mapa;
}

export async function mapa({ q }) {
  const d = await feed({ limite: 60 });
  const destino = Number(q.get('ir')) || null;
  let cat = '', busca = '', sel = null;
  const cats = [['', t('Todo'), 'todo'], ...Object.entries(estado.catalogo.categorias).map(([k, v]) => [k, t(v), k])];
  return { titulo: t('Mapa'), html: html`<div class="mapa-pag"><h1 class="sr">${t('Mapa')}</h1><div class="mapa" data-mapa></div>
    <div class="mapa-sup"><div class="buscador">${ic('buscar')}<label class="sr" for="qm">${t('Buscar en el mapa')}</label><input id="qm" type="search" placeholder="${t('Buscar en el mapa')}"></div><div class="carril" style="padding-top:0">${cats.map(([k, v, i]) => html`<button class="chip" data-cat="${k}" aria-pressed="${String(!k)}">${ic(i, 'p')}${v}</button>`)}</div></div>
    <div class="mapa-bot"><button data-gps aria-label="${t('Usar mi ubicación')}">${ic('brujula')}</button><button data-3d aria-label="${t('Cambiar entre vista 2D y 3D')}">2D</button></div>
    <section class="panel min" aria-label="${t('Lugares en el mapa')}"><button class="asa" aria-expanded="false"><span data-asa></span></button><div class="cuerpo" data-lista></div></section></div>`,
  montar(el) {
    let mapa, m, marcas = [], vivo = true; const panel = $('.panel', el), lista = $('[data-lista]', el);
    const visibles = () => d.items.filter((n) => (!cat || n.categoria === cat) && (!busca || `${n.nombre} ${n.producto.nombre} ${n.barrio} ${n.subtitulo}`.toLowerCase().includes(busca)));
    const abrir = (si) => { panel.classList.toggle('min', !si); $('.asa', el).setAttribute('aria-expanded', si); };
    const pintarLista = () => {
      const v = visibles(), cerca = v.filter((n) => n.minutos <= 15).length;
      $('[data-asa]', el).textContent = cerca ? t('{n} lugares a menos de 15 min', { n: cerca }) : t('{n} lugares, por distancia', { n: v.length });
      lista.innerHTML = (v.length ? html`${v.map(filaNegocio)}` : vacio(t('No encontramos nada así'), t('Prueba con otra palabra.'))).s;
    };
    const elegir = (n) => {
      sel = n; $('[data-asa]', el).textContent = n.nombre;
      lista.innerHTML = html`${filaNegocio(n)}<button class="btn" data-llegar="${n.id}">${ic('ir')}${t('Cómo llegar a pie')}</button><button class="enlace" data-todos>${t('Ver todos los lugares')}</button>`.s; abrir(true);
      mapa?.easeTo({ center: [n.punto.lng, n.punto.lat], zoom: Math.max(mapa.getZoom(), 16), offset: [0, -120], duration: quieto() ? 0 : 700 }); agrupar();
    };
    // Los pines que se tocan se juntan en un número; al tocarlo, el mapa se acerca.
    const agrupar = () => {
      if (!mapa) return; marcas.forEach((x) => x.remove()); marcas = [];
      const grupos = [];
      for (const n of visibles()) { const p = mapa.project([n.punto.lng, n.punto.lat]); const g = n !== sel && grupos.find((x) => x.ns[0] !== sel && Math.hypot(x.p.x - p.x, x.p.y - p.y) < 46); g ? g.ns.push(n) : grupos.push({ p, ns: [n] }); }
      for (const { ns } of grupos) {
        const b = document.createElement('button'); const n = ns[0];
        b.className = `pin ${ns.length > 1 ? 'num' : ''} ${n === sel ? 'act' : ''}`; b.setAttribute('aria-label', ns.length > 1 ? t('{n} lugares juntos, acercar', { n: ns.length }) : n.nombre);
        b.innerHTML = ns.length > 1 ? String(ns.length) : foto(n.foto, n.categoria, { ancho: '50px' }).s;
        b.onclick = (e) => { e.stopPropagation(); if (ns.length === 1) return elegir(n); const bb = ns.reduce((x, y) => x.extend([y.punto.lng, y.punto.lat]), new m.LngLatBounds([n.punto.lng, n.punto.lat], [n.punto.lng, n.punto.lat])); mapa.fitBounds(bb, { padding: { top: 170, bottom: 240, left: 70, right: 70 }, maxZoom: 18.5, duration: quieto() ? 0 : 700 }); };
        marcas.push(new m.Marker({ element: b }).setLngLat([n.punto.lng, n.punto.lat]).addTo(mapa));
      }
    };
    const llegar = async (id) => {
      const n = d.items.find((x) => x.id === id); if (!n) return;
      const yo = coords(); const r = await POST('/como-llegar', { negocio_id: id, lat: yo.lat, lng: yo.lng });
      if (!vivo) return; elegir(n); abrir(false);
      $('[data-asa]', el).textContent = t(r.por_calles ? '{m} min a pie hasta {n}' : 'Unos {m} min a pie hasta {n}, en línea directa', { m: r.minutos, n: n.nombre }); if (!r.por_calles) toast(t('No encontramos un camino a pie por calles. Mostramos la línea directa.'));
      if (mapa) { mapa.stop(); dibujarRuta(mapa, r.linea); mapa.fitBounds(limites(m, r.linea), { padding: { top: 170, bottom: 250, left: 60, right: 60 }, pitch: 45, duration: quieto() ? 0 : 900 }); }
    };
    const refrescar = () => { sel = null; pintarLista(); agrupar(); };
    $('.asa', el).onclick = () => abrir(panel.classList.contains('min'));
    alTocar(el, '[data-cat]', (b) => { cat = b.dataset.cat; $$('[data-cat]', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); refrescar(); });
    $('#qm', el).oninput = (e) => { busca = e.target.value.trim().toLowerCase(); refrescar(); if (busca) abrir(true); };
    alTocar(el, '[data-llegar]', (b) => llegar(Number(b.dataset.llegar)).catch((e) => toast(e.message, true)));
    alTocar(el, '[data-todos]', refrescar);
    $('[data-3d]', el).onclick = (e) => { if (!mapa) return; const plano = mapa.getPitch() > 10; mapa.easeTo({ pitch: plano ? 0 : 55, bearing: plano ? 0 : -18 }); e.currentTarget.textContent = plano ? '3D' : '2D'; };
    $('[data-gps]', el).onclick = async () => { try { await pedirUbicacion(); local.poner('visto', true); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { toast(e.message, true); } };
    pintarLista();
    const yo = coords();
    nuevoMapa($('[data-mapa]', el), { center: [yo.lng, yo.lat], zoom: 12.5, pitch: 0 }).then((x) => {
      ({ m, mapa } = x); if (!vivo) return mapa.remove();
      const p = document.createElement('div'); p.className = 'yo-pin'; p.setAttribute('role', 'img'); p.setAttribute('aria-label', lugar()); new m.Marker({ element: p }).setLngLat([yo.lng, yo.lat]).addTo(mapa);
      mapa.on('moveend', agrupar); agrupar();
      if (destino) llegar(destino).catch((e) => toast(e.message, true));
      // El acercamiento espera a que haya mapa que mostrar, y no interrumpe si ya tocaron un lugar.
      else mapa.once('load', () => { if (!sel) mapa.easeTo({ center: [yo.lng, yo.lat], zoom: 15.4, pitch: 55, bearing: -18, offset: [0, -60], duration: quieto() ? 0 : 2200 }); });
    }).catch((e) => { if (!vivo) return; console.error(e); $('[data-mapa]', el).innerHTML = html`<div class="centro" style="padding-top:170px"><img src="/img/mascota-cabeza.webp" alt="" width="72"><p>${t('El mapa no cargó, pero la lista de lugares funciona.')}</p>${botonReintentar()}</div>`.s; });
    return () => { vivo = false; mapa?.remove(); };
  } };
}

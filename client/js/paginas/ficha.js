import { html, $, t, GET, POST, estado, local, cop, usd, hora, fecha, hoy, cuando, caminando, wa, coords } from '../nucleo.js';
import { ic, foto, cabecera, chipPrecio, chipFormal, estrellas, tabs, usarTabs, aviso, vacio, barra, campo, enviar, usarPrecio, precioEscrito, compartir } from '../ui.js';
import { esFavorito, alternarFavorito } from './explorar.js';
import { crearMapaLugar, botonReintentar } from './mapa.js';

const R = Math.PI / 180;
const metros = (a, b) => 2 * 6371000 * Math.asin(Math.sqrt(Math.sin(((b.lat - a.lat) * R) / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(((b.lng - a.lng) * R) / 2) ** 2));
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const TIPO_PUNTO = { local: 'Local fijo', zona: 'Punto de encuentro', muelle: 'Muelle o playa de salida' };
export const unidad = (u) => t(estado.catalogo.unidades[u]);

const tarjetaResena = (r) => html`<article class="tarj pila"><div class="fila"><span class="logo" style="width:42px;height:42px;border-width:2px;font-size:.9375rem;--c:var(--sl-gris)" aria-hidden="true">${r.autor[0]}</span><b class="crece">${r.autor}</b>${estrellas(r.estrellas)}</div><span class="gris peq">${cuando(r.creado_en)} · ${r.origen === 'qr' ? t('QR en el lugar') : t('Reserva completada')}</span>${r.texto && html`<p>${r.texto}</p>`}${r.etiquetas.length > 0 && html`<span class="gris peq">${r.etiquetas.join(' · ')}</span>`}${!r.pago_publicado && html`<span class="est alto">${ic('alto', 'p')}${t('Dice que pagó otro precio')}</span>`}</article>`;

export async function ficha({ params }) {
  const [n, resenas] = await Promise.all([GET(`/negocios/${params.id}`), GET(`/negocios/${params.id}/resenas`)]);
  const yo = coords();
  const puntos = n.puntos.map((p) => { const m = metros(yo, p); const min = Math.max(1, Math.round(m / 80)); return { ...p, m, texto: caminando(min, m) }; }).sort((a, b) => a.m - b.m);
  const top = n.productos.find((p) => p.precio.estado !== 'en_revision') || n.productos[0];
  const consulta = wa(n.whatsapp, `Hola, ${n.nombre}. Los vi en TURitmo y quiero consultar por ${top?.nombre || 'sus servicios'}.`);
  const red = (k, url) => n.redes[k] && html`<a class="btn claro chico" href="${url}${n.redes[k]}" target="_blank" rel="noopener noreferrer">${ic('fuera', 'p')}${k === 'instagram' ? 'Instagram' : 'TikTok'} @${n.redes[k]}</a>`;
  const dia = new Date(`${hoy()}T12:00:00Z`).getUTCDay();
  const VISTAS = {
    info: () => html`<div class="pila g" data-paso><p>${n.descripcion}</p><section class="pila"><h2>${t('Dónde atiende')}</h2><div class="mapa-ruta" data-mapa role="img" aria-label="${t('Ubicación de {n} en el mapa', { n: n.nombre })}"></div>${puntos.map((p, i) => html`<div class="tarj fila" ${i === 0 && html`style="border:2px solid var(--sl-marca-oscuro)"`}><span class="crece"><b>${p.nombre}</b><br><span class="gris peq">${t(TIPO_PUNTO[p.tipo])}${i === 0 && n.puntos.length > 1 ? ` · ${t('el más cercano')}` : ''}</span></span><b>${p.texto}</b></div>`)}<a class="btn sec" href="#/mapa?ir=${n.id}">${ic('ir')}${t('Cómo llegar')}</a><p class="gris peq">${t('Puntos fijos. Nunca mostramos ubicación en vivo.')}</p></section>
      ${(n.videos.length > 0 || Object.keys(n.redes).length > 0) && html`<section class="pila m"><h2>${t('En sus redes')}</h2>${n.videos.length > 0 && html`<div class="carril">${n.videos.map((v) => html`<video src="/${v.archivo}" controls muted playsinline preload="none" style="height:240px;width:160px;object-fit:cover;border-radius:24px;background:var(--sl-carbon)" aria-label="${v.titulo}"></video>`)}</div>`}<div class="fila envuelve">${red('instagram', 'https://instagram.com/')}${red('tiktok', 'https://tiktok.com/@')}</div></section>`}
      <section class="pila"><h2>${t('Horario')}</h2>${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<div class="fila entre ${d === dia ? 'fuerte' : ''}"><span>${d === dia ? `${t('Hoy')}, ` : ''}${t(DIAS[d])}</span><span>${n.horario.cerrado.includes(d) ? t('Cerrado') : `${hora(n.horario.abre)} – ${hora(n.horario.cierra)}`}</span></div>`)}</section>
      <section class="pila"><h2>${t('Formalización')}</h2>${barra(n.formalizacion.porcentaje)}<p>${t('{h} de {n} pasos, según lo que declara el negocio.', { h: n.formalizacion.hechos, n: n.formalizacion.total })}</p>${aviso(t('Es informativo: no cambia su lugar en la app.'))}</section></div>`,
    servicios: () => html`<div class="pila m" data-paso>${n.productos.map((p) => html`<article class="tarj fila" style="align-items:flex-start"><span class="mini">${foto(p.foto, n.categoria, { ancho: '72px' })}</span><div class="crece pila" style="gap:5px"><h3>${p.nombre}</h3>${p.descripcion && html`<span class="gris peq">${p.descripcion}</span>`}<span><b class="precio" style="font-size:1.25rem">${cop(p.precio_cop)}</b> <span class="gris peq">${unidad(p.unidad)} · ${usd(p.precio_cop)}</span></span>${chipPrecio(p.precio)}<div class="fila envuelve">${!n.bloqueo && html`<a class="btn chico" href="#/reservar/${n.id}?p=${p.id}">${t('Reservar')}</a>`}<a class="enlace peligro peq" href="#/reportar/${n.id}?p=${p.id}">${t('Reportar cobro')}</a></div></div></article>`)}<p class="gris peq">${t('El precio se compara con la mediana de productos parecidos en la misma zona. El valor en dólares es orientativo.')}</p></div>`,
    resenas: () => html`<div class="pila m" data-paso>${n.resumen.total > 0 && html`<p><b>${n.resumen.promedio.toLocaleString('es-CO')}</b> ${t('de 5')}${n.resumen.pago_justo != null ? ` · ${t('{n} % pagó el precio publicado', { n: n.resumen.pago_justo })}` : ''}</p>`}${resenas.length ? resenas.map(tarjetaResena) : vacio(t('Sin reseñas aún'), t('Solo opina quien visitó: con una reserva completada o el QR del lugar.'))}</div>`,
  };
  return { titulo: n.nombre, html: html`<div class="fch">${foto(n.foto || top?.foto, n.categoria, { ya: true, ancho: '560px' })}<div class="botones"><a href="#" data-atras aria-label="${t('Volver')}">${ic('volver')}</a><button class="ico-btn" style="margin-right:0" data-fav aria-pressed="${String(esFavorito(n.id))}" data-rebote aria-label="${t('Guardar')}">${ic('corazon')}</button><button data-comp aria-label="${t('Compartir')}">${ic('compartir')}</button></div>${n.es_demo && html`<span class="sello">${t('Foto ilustrativa')}</span>`}</div>
    <div class="pag"><span class="logo ficha-logo" style="--c:var(--sl-tipo-${n.categoria})" aria-hidden="true">${$logo(n)}</span>
    <div class="pila"><h1>${n.nombre}</h1><span class="gris">${n.subtitulo} · ${n.barrio}</span>${n.resumen.total ? html`<span class="fila envuelve" style="gap:8px">${estrellas(n.resumen.promedio)}<b>${n.resumen.promedio.toLocaleString('es-CO')}</b><span class="gris peq">${t(n.resumen.total === 1 ? '1 visita verificada' : '{n} visitas verificadas', { n: n.resumen.total })}</span></span>` : html`<span class="gris peq">${t('Sin reseñas aún')}</span>`}
      <div class="fila envuelve" style="gap:8px">${chipFormal(n.formalizacion.estado)}${top && chipPrecio(top.precio, n.resumen.pago_justo, true)}</div><div class="fila envuelve peq" style="gap:6px 14px"><span class="fila fuerte" style="gap:4px">${ic('pin', 'p')}${puntos[0].texto}</span><b class="${n.abierto ? 'verde' : 'rojo'}">● ${n.abierto ? t('Abierto') : t('Cerrado')}</b><span class="gris">${n.abierto ? `${t('Cierra')} ${hora(n.horario.cierra)}` : `${t('Abre')} ${hora(n.horario.abre)}`}</span></div></div>
    ${top && html`<div class="tarj fila"><span class="mini">${foto(top.foto, n.categoria, { ancho: '72px' })}</span><span class="crece"><b>${top.nombre}</b><br><span class="gris peq">${unidad(top.unidad)}</span></span><span class="der"><b class="precio" style="font-size:1.375rem">$${numeroContado(top.precio_cop)}</b><br><span class="gris peq">${usd(top.precio_cop)}</span></span></div>`}
    ${n.bloqueo ? html`<div class="tarj arena fila" style="align-items:flex-start">${ic('candado')}<div class="crece"><b>${t('Reservas aún no disponibles')}</b><br>${t(n.bloqueo.mensaje)} ${t('Puedes consultar por WhatsApp mientras completa su formalización.')}</div></div><a class="btn" href="${consulta}" target="_blank" rel="noopener noreferrer">${ic('chat')}${t('Consultar por WhatsApp')}</a>`
      : html`<div class="fila"><a class="btn crece" href="#/reservar/${n.id}">${ic('calendario')}${t('Reservar')}</a><a class="btn sec" style="width:56px;height:56px;padding:0" href="${consulta}" target="_blank" rel="noopener noreferrer" aria-label="${t('Consultar por WhatsApp')}">${ic('chat')}</a></div>`}
    ${tabs([['info', t('Info')], ['servicios', t('Servicios')], ['resenas', t('Reseñas')]], 'info', n.nombre)}<div data-vista></div>
    ${top && html`<a class="btn rep-sec" href="#/reportar/${n.id}">${ic('alto')}${t('¿Te cobraron otro precio? Repórtalo')}</a>`}${n.es_demo && html`<p class="gris peq centro" style="padding:0">${t('Negocio ficticio de demostración.')}</p>`}</div>`,
  montar(el) {
    const v = $('[data-vista]', el); let mapa, ojo;
    const quitar = () => { ojo?.disconnect(); mapa?.remove(); mapa = null; };
    const poner = (k) => {
      quitar(); v.innerHTML = VISTAS[k]().s;
      const caja = $('[data-mapa]', v); if (!caja) return;
      // El mapa se descarga solo si la persona llega hasta él: cuida los datos del celular.
      ojo = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return; ojo.disconnect();
        crearMapaLugar(caja, puntos, foto(n.foto || top?.foto, n.categoria, { ancho: '50px' })).then((x) => { if (caja.isConnected) mapa = x; else x.remove(); })
          .catch((e) => { if (!caja.isConnected) return; console.error(e); caja.innerHTML = html`<div class="centro"><p>${t('El mapa no cargó.')}</p>${botonReintentar()}</div>`.s; });
      }, { rootMargin: '150px' }); ojo.observe(caja);
    };
    usarTabs(el, poner); poner('info');
    $('[data-fav]', el).onclick = (e) => alternarFavorito(n.id, e.currentTarget);
    $('[data-comp]', el).onclick = () => compartir(n.nombre, location.href);
    return quitar;
  } };
}
const $logo = (n) => n.nombre.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
// El contador CSS no pone separador de miles: se anima la parte de miles y el resto queda fijo.
const numeroContado = (p) => (p >= 1000 && p < 1e6 ? html`<span aria-hidden="true"><span data-contar style="--fin:${Math.floor(p / 1000)}"></span>.${String(p % 1000).padStart(3, '0')}</span><span class="sr">${p}</span>` : p.toLocaleString('es-CO'));

export async function reportar({ params, q }) {
  const n = await GET(`/negocios/${params.id}`);
  let p = n.productos.find((x) => x.id === Number(q.get('p'))) || n.productos[0];
  return { titulo: t('Reportar cobro'), pie: true, html: html`${cabecera(t('Reportar cobro'))}<form class="pag" id="f" novalidate>
    <div class="campo" data-campo="producto"><label for="prod">${t('¿Qué pagaste?')}</label><select id="prod">${n.productos.map((x) => html`<option value="${x.id}" ${x === p && html`selected`}>${x.nombre} · ${cop(x.precio_cop)}</option>`)}</select></div>
    <div class="tarj fila entre"><span>${t('Precio publicado')}</span><b class="precio" style="font-size:1.25rem" data-pub>${cop(p.precio_cop)}</b></div>
    <div class="campo" data-campo="precio_cobrado"><label for="cob">${t('¿Cuánto te cobraron?')}</label><div class="con-signo"><span>$</span><input id="cob" inputmode="numeric" maxlength="12" autocomplete="off"><em>COP</em></div></div>
    <div class="campo" data-campo="fecha"><label for="fec">${t('¿Cuándo fue?')}</label><input id="fec" type="date" value="${hoy()}" max="${hoy()}"></div>
    ${campo('texto', t('Comentario'), { opcional: true, area: true, max: 140, pista: t('Ej.: cobraron el patacón aparte') })}${aviso(t('El negocio no sabrá quién lo reportó. El equipo lo revisa y puede pedir un ajuste.'), 'a', 'ojo')}</form>
    <div class="pie"><button class="btn rep" form="f">${ic('alto')}${t('Enviar reporte')}</button></div>`,
  montar(el) {
    usarPrecio($('#cob', el)); $('#prod', el).onchange = (e) => { p = n.productos.find((x) => x.id === Number(e.target.value)); $('[data-pub]', el).textContent = cop(p.precio_cop); };
    $('#f', el).onsubmit = (e) => { e.preventDefault(); enviar($('.pie .btn', el), el, async () => {
      const cobrado = precioEscrito($('#cob', el).value);
      if (!cobrado || cobrado < 500) throw Object.assign(new Error(t('Escribe el valor completo en pesos: si fueron 50 mil, pon 50.000.')), { campo: 'precio_cobrado' });
      const r = await POST('/reportes', { tipo: 'cobro', product_id: p.id, precio_cobrado: cobrado, fecha: $('#fec', el).value, texto: $('#c-texto', el).value });
      local.poner('reportes', [r.id, ...local.leer('reportes', [])]);
      $('#app').classList.remove('con-pie');
      el.innerHTML = html`<div class="pag"><img class="mascota-g" src="/img/mascota-medio.webp" alt="" width="210" height="217"><h1 tabindex="-1">${t('Reporte recibido')}</h1><span class="est rev">${ic('reloj', 'p')}${t('En revisión')}</span><div class="tarj pila"><div class="fila entre"><span>${t('Te cobraron')}</span><b class="rojo">${cop(cobrado)}</b></div><div class="fila entre"><span>${t('Precio publicado')}</span><b>${cop(p.precio_cop)}</b></div></div><h2>${t('Qué pasa después')}</h2><ol class="pila m"><li class="fila"><span class="redondo">1</span>${t('El equipo compara lo que pagaste con el precio publicado.')}</li><li class="fila"><span class="redondo">2</span>${t('Si hace falta, pide al negocio un ajuste y le explica por qué.')}</li></ol><a class="btn" href="#/negocio-ver/${n.id}">${t('Volver a la ficha')}</a></div>`.s;
      $('h1', el).focus(); window.scrollTo(0, 0);
    }); };
  } };
}

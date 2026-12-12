import { html, $, $$, GET, POST, PATCH, estado, local, negocioId, cop, hora, fecha, hoy, cuando, personas, wa, alTocar } from '../nucleo.js';
import { ic, cabecera, campana, chipReserva, estrellas, aviso, vacio, barra, numero, tabs, usarTabs, opciones, usarOpciones, elegidas, enviar, confirmar, escuchar, toast } from '../ui.js';
import { calendario } from '../calendario.js';
import { selHorario, leerHorario } from './registro.js';
import { ir, pintar } from '../app.js';

export const gestion = () => GET(`/negocios/${negocioId()}/gestion`);
const reservasDe = () => GET(`/negocios/${negocioId()}/reservas`);
const linea = (r) => `${r.producto} · ${fecha(r.fecha)} · ${hora(r.hora)} · ${personas(r.personas)}`;

export async function inicio() {
  if (estado.usuario?.rol === 'misionero' && !estado.negocioActivo) return misionero();
  if (!estado.usuario) { ir('#/acceso', true); return null; }
  if (!negocioId()) { ir(estado.usuario.rol === 'admin' ? '#/admin' : '#/registro', true); return null; }
  let n, rs;
  try { [n, rs] = await Promise.all([gestion(), reservasDe()]); } catch (e) { if (estado.negocioActivo && [403, 404].includes(e.estado)) { estado.negocioActivo = null; local.poner('negocioActivo', null); return misionero(); } throw e; }
  const pend = rs.filter((r) => r.estado === 'pendiente'); const califica = rs.filter((r) => r.estado === 'completada' && !r.ya_calificaste); const r = pend[0];
  const proxima = rs.find((x) => x.estado === 'confirmada' && x.fecha >= hoy());
  const principal = r ? html`<section class="tarj mostaza pila m"><div class="fila entre"><span class="gris peq fuerte">LO MÁS IMPORTANTE HOY</span><span class="est pend">${ic('reloj', 'p')}${pend.length} nueva${pend.length > 1 && "s"}</span></div><h2>${r.cliente} quiere reservar</h2><p>${linea(r)}</p><a class="btn" href="#/negocio/reservas">Revisar y confirmar</a></section>`
    : n.bloqueo ? html`<section class="tarj mostaza pila m"><span class="gris peq fuerte">LO MÁS IMPORTANTE HOY</span><h2>Abre tus reservas</h2><p>${n.bloqueo.mensaje} Mientras tanto, tu vitrina se ve y te pueden consultar.</p><a class="btn" href="#/negocio/formalizacion/${n.bloqueo.exige}">Registrar el número</a></section>`
      : proxima ? html`<section class="tarj mostaza pila m"><span class="gris peq fuerte">TU PRÓXIMA VISITA</span><h2>${proxima.cliente}</h2><p>${linea(proxima)}</p><p class="peq">Cuando llegue, escanea el QR de su comprobante con la cámara de tu celular.</p></section>`
        : html`<section class="tarj mostaza pila m"><span class="gris peq fuerte">TODO AL DÍA</span><h2>No tienes reservas por responder</h2><p>Comparte tu vitrina para que más personas te encuentren.</p><a class="btn" href="#/negocio-ver/${n.id}">Ver mi vitrina</a></section>`;
  const acceso = (h, i, x, k) => html`<a class="tarj pila" style="justify-items:center;padding:16px 6px;text-align:center" href="${h}"><span class="verde">${ic(i)}</span><b class="peq">${x}${k > 0 && ` (${k})`}</b></a>`;
  return { titulo: 'Mi negocio', html: html`${cabecera('Mi negocio', { volver: false, sub: n.nombre, accion: campana() })}<div class="pag" data-escalon>${principal}
    <div class="dos">${[['#/negocio/vitrina/1', 'video', n.vitrina, 'Tu vitrina digital', 'Fotos, productos y redes'], ['#/negocio/formalizacion', 'escudo', n.formalizacion.porcentaje, 'Tu camino a la formalidad', 'Pasos guiados, opcional']].map(([h, i, p, a, b]) => html`<a class="tarj pila" href="${h}" style="align-content:space-between"><div class="fila entre"><span class="verde">${ic(i)}</span><b class="titulo" style="font-size:1.25rem">${numero(p, ' %')}</b></div><b class="titulo">${a}</b><span class="gris peq">${b}</span>${barra(p)}</a>`)}</div>
    <div class="tres">${acceso('#/negocio/agenda', 'calendario', 'Agenda')}${acceso('#/negocio/reservas', 'documento', 'Reservas', pend.length + califica.length)}${acceso('#/negocio/mas', 'puntos', 'Ver más')}</div><a class="btn sec" href="#/negocio/qr">${ic('qr')}Mostrar mi QR de visita</a></div>`,
  montar() { const firma = (x) => x.map((y) => y.id + y.estado).join(); const reloj = setInterval(async () => { if (document.hidden) return; try { if (firma(await reservasDe()) !== firma(rs)) { pintar(); toast('Tus reservas cambiaron'); } } catch { /* siguiente vuelta */ } }, 8000); return () => clearInterval(reloj); } };
}

async function misionero() {
  const ns = await GET('/misionero/negocios');
  return { titulo: 'Mis emprendedores', html: html`${cabecera('Mis emprendedores', { volver: false, sub: `Misionero · ${estado.usuario.nombre}`, accion: campana() })}<div class="pag" data-escalon><a class="btn" href="#/registro">${ic('mas')}Registrar emprendedor</a>${ns.length ? ns.map((n) => html`<button class="tarj pila" data-activar="${n.id}"><div class="fila entre"><b class="titulo">${n.nombre}</b>${n.por_confirmar > 0 && html`<span class="est pend">${ic('reloj', 'p')}${n.por_confirmar} por confirmar</span>`}</div><span class="gris peq">${n.dueno} · ${n.barrio}</span><span class="peq">Formalidad: ${n.formalizacion} %</span>${barra(n.formalizacion)}</button>`) : vacio('Aún no registras a nadie', 'Empieza con alguien de tu barrio: toma unos minutos.')}<p class="gris peq">Todo lo que haces en nombre de alguien queda registrado.</p></div>`,
    montar(el) { alTocar(el, '[data-activar]', (b) => { const n = ns.find((x) => x.id === Number(b.dataset.activar)); estado.negocioActivo = { id: n.id, nombre: n.nombre, dueno: n.dueno }; local.poner('negocioActivo', estado.negocioActivo); pintar(); }); } };
}

export async function mas() {
  const n = await gestion(); const s = n.semana;
  const fila = (h, i, a, b) => html`<a class="renglon" href="${h}"><span class="redondo">${ic(i)}</span><span class="crece"><b>${a}</b><small>${b}</small></span>${ic('sigue')}</a>`;
  return { titulo: 'Más de mi negocio', html: html`${cabecera('Más de mi negocio')}<div class="pag"><div class="dos"><div class="tarj"><b class="precio" style="font-size:1.75rem">${numero(s.reservas)}</b><br><span class="peq gris">reservas en 7 días</span></div><div class="tarj"><b class="precio" style="font-size:1.75rem">${numero(s.resenas)}</b><br><span class="peq gris">reseñas en 7 días</span></div></div>
    <div class="lista">${fila('#/negocio/formalizacion', 'escudo', 'Tu camino a la formalidad', `${n.formalizacion.porcentaje} % completado`)}${fila('#/negocio/aliados', 'aliados', 'Red de aliados', 'Negocios cerca para trabajar juntos')}${fila('#/negocio/resenas', 'estrella', 'Reseñas', n.resumen.total ? `${n.resumen.promedio.toLocaleString('es-CO')} · ${n.resumen.total} ${n.resumen.total === 1 ? 'visita verificada' : 'visitas verificadas'}` : 'Aún no tienes')}${fila('#/negocio/proteccion', 'bandera', 'Protección', 'Apelar una reseña o reportar una amenaza')}${fila('#/negocio/qr', 'qr', 'Mi QR de visita', 'Para que te califiquen sin reserva')}${fila(`#/negocio-ver/${n.id}`, 'negocio', 'Ver como turista', 'Así se ve tu vitrina')}</div>${n.misionero && html`<div class="tarj fila"><span class="redondo">${ic('perfil')}</span><span><span class="gris peq">Tu misionero</span><br><b>${n.misionero.nombre}</b></span></div>`}</div>` };
}

export async function reservas() {
  const [n, rs] = await Promise.all([gestion(), reservasDe()]);
  const g = { pend: rs.filter((r) => r.estado === 'pendiente'), prox: rs.filter((r) => r.estado === 'confirmada'), pas: rs.filter((r) => ['completada', 'cancelada'].includes(r.estado)).reverse() };
  const msj = (r, x) => wa(r.celular, x);
  const tarjeta = (r) => html`<article class="tarj pila m ${r.estado === 'pendiente' ? 'mostaza' : ''}"><div class="fila entre" style="align-items:flex-start"><b class="titulo" style="font-size:1.125rem">${r.cliente}</b>${chipReserva(r.estado)}</div><div><b>${r.producto}</b><br>${fecha(r.fecha)} · ${hora(r.hora)} · ${personas(r.personas)} · ${cop(r.total)}<br><span class="gris peq">${r.codigo}${r.cliente_promedio ? ` · otros negocios lo califican con ★ ${r.cliente_promedio.toFixed(1)}` : ''}</span></div>${r.nota && html`<p class="peq">«${r.nota}»</p>`}
    ${r.estado === 'pendiente' && html`<div class="dos"><button class="btn sec" data-r="${r.id}" data-a="cancelada">Rechazar</button><button class="btn" data-r="${r.id}" data-a="confirmada">${ic('check')}Confirmar</button></div>`}
    ${r.estado === 'confirmada' && html`<p class="peq gris">Cuando llegue, escanea el QR de su comprobante con la cámara de tu celular.</p><div class="dos">${r.celular ? html`<a class="btn sec chico" target="_blank" rel="noopener noreferrer" href="${msj(r, `Hola, ${r.cliente}. Confirmamos tu reserva ${r.codigo} en ${n.nombre}: ${r.producto}, ${fecha(r.fecha)} a las ${hora(r.hora)}. ¡Te esperamos!`)}">${ic('chat', 'p')}Escribirle</a>` : html`<span></span>`}<button class="btn chico" data-r="${r.id}" data-a="completada">Ya vino</button></div><button class="enlace peligro peq" data-r="${r.id}" data-a="cancelada">Cancelar reserva</button>`}
    ${r.estado === 'completada' && (r.ya_calificaste ? html`<span class="gris peq">Ya calificaste a este cliente.</span>` : html`<a class="btn sec" href="#/negocio/calificar/${r.id}">Calificar a ${r.cliente.split(' ')[0]}</a>`)}</article>`;
  const VACIO = { pend: ['Nada por confirmar', 'Cuando alguien reserve, aparece aquí.'], prox: ['Sin próximas visitas', 'Las reservas confirmadas aparecen aquí.'], pas: ['Aún no hay visitas', 'Tu historial aparece aquí.'] };
  const ini = g.pend.length ? 'pend' : g.prox.length ? 'prox' : 'pas';
  return { titulo: 'Reservas', html: html`${cabecera('Reservas')}<div class="pag">${n.bloqueo && aviso(html`${n.bloqueo.mensaje} <a href="#/negocio/formalizacion/${n.bloqueo.exige}">Registrarlo</a>`, 'a', 'candado')}${tabs([['pend', `Por confirmar (${g.pend.length})`], ['prox', `Próximas (${g.prox.length})`], ['pas', 'Pasadas']], ini, 'Reservas')}<div data-l class="pila m"></div></div>`,
    montar(el) {
      const poner = (k) => { $('[data-l]', el).innerHTML = (g[k].length ? html`${g[k].map(tarjeta)}` : vacio(...VACIO[k])).s; };
      usarTabs(el, poner); poner(ini);
      alTocar(el, '[data-r]', async (b) => {
        const r = rs.find((x) => x.id === Number(b.dataset.r)), a = b.dataset.a;
        if (a === 'cancelada' && !(await confirmar(r.estado === 'pendiente' ? '¿Rechazar esta reserva?' : '¿Cancelar esta reserva?', `${r.cliente} recibirá el aviso y la hora quedará libre.`, 'Sí, seguir', true))) return;
        enviar(b, el, async () => { await PATCH(`/reservas/${r.id}`, { estado: a }); toast({ confirmada: 'Reserva confirmada', cancelada: 'Reserva cancelada', completada: 'Visita completada' }[a]); if (a === 'completada') ir(`#/negocio/calificar/${r.id}`); else pintar(); });
      });
    } };
}

export async function calificarCliente({ params }) {
  const r = (await reservasDe()).find((x) => x.id === Number(params.id));
  if (!r || r.estado !== 'completada' || r.ya_calificaste) { ir('#/negocio/reservas', true); return null; }
  const nombre = r.cliente.split(' ')[0]; let n = 0; const TX = ['', 'Muy mal', 'Mal', 'Regular', 'Bien', 'Excelente'];
  return { titulo: 'Calificar al turista', pie: true, html: html`${cabecera('Calificar al turista')}<form class="pag" id="f"><h2 style="font-size:1.5rem">¿Cómo te fue con ${nombre}?</h2><p class="gris">${linea(r)}</p>${escuchar(`¿Cómo te fue con ${nombre}? Toca de una a cinco estrellas.`)}<div class="campo" data-campo="estrellas"><div class="calif" role="radiogroup" aria-label="Estrellas">${[1, 2, 3, 4, 5].map((i) => html`<button type="button" role="radio" aria-checked="false" data-e="${i}" aria-label="${i} de 5" data-rebote>${ic('estrella')}</button>`)}</div><b data-tx>Toca las estrellas</b></div><div class="campo"><span class="etq">Toca lo que aplique</span>${opciones('etq', [['Puntual', 'Puntual'], ['Respetuoso', 'Respetuoso'], ['Pagó el precio publicado', 'Pagó el precio publicado']], [], true)}</div>${aviso(`Calificación ciega: ${nombre} no la ve. Solo la ven otros negocios, como promedio.`, 'a', 'ojo')}<a class="btn rep-sec" href="#/negocio/amenaza">${ic('bandera')}¿Te presionaron o amenazaron? Reportar</a></form><div class="pie"><button class="btn" form="f">Enviar calificación</button></div>`,
    montar(el) { usarOpciones(el); alTocar(el, '[data-e]', (b) => { n = Number(b.dataset.e); $$('[data-e]', el).forEach((x, i) => { x.classList.toggle('si', i < n); x.setAttribute('aria-checked', i === n - 1); }); $('[data-tx]', el).textContent = `${n} de 5 · ${TX[n]}`; });
      $('#f', el).onsubmit = (e) => { e.preventDefault(); enviar($('.pie .btn', el), el, async () => { if (!n) throw Object.assign(new Error('Elige de 1 a 5 estrellas.'), { campo: 'estrellas' }); await POST('/calificaciones-cliente', { reserva_id: r.id, estrellas: n, etiquetas: elegidas(el, 'etq') }); toast('Calificación enviada'); ir('#/negocio/reservas'); }); }; } };
}

export async function agenda() {
  const [n, rs] = await Promise.all([gestion(), reservasDe()]);
  const activas = rs.filter((r) => ['pendiente', 'confirmada'].includes(r.estado)); let sel = hoy();
  const cerradoSemanal = (f) => n.horario.cerrado.includes(new Date(`${f}T12:00:00Z`).getUTCDay());
  return { titulo: 'Agenda', html: html`${cabecera('Agenda')}<div class="pag"><div data-cal></div><section data-del-dia class="pila m"></section><details class="tarj"><summary class="fila entre fuerte" style="min-height:48px;cursor:pointer;list-style:none">Horario de atención${ic('abajo')}</summary><form class="pila m" id="h" style="padding-top:12px">${selHorario(n.horario)}<button class="btn">Guardar horario</button></form></details></div>`,
    montar(el) {
      const dia = () => { const suyas = activas.filter((r) => r.fecha === sel), bloqueado = n.dias_bloqueados.includes(sel), semanal = cerradoSemanal(sel);
        $('[data-del-dia]', el).innerHTML = html`<h2 class="inicial">${fecha(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${suyas.map((r) => html`<a class="tarj fila" href="#/negocio/reservas"><b class="titulo">${hora(r.hora)}</b><span class="crece pila" style="gap:4px"><span>${r.cliente} (${r.personas}) · ${r.producto}</span>${chipReserva(r.estado)}</span></a>`)}${!suyas.length && html`<p class="gris">${bloqueado || semanal ? 'Ese día está cerrado.' : 'Sin reservas este día.'}</p>`}${!semanal && sel >= hoy() && html`<button class="btn sec" data-cerrar-dia>${bloqueado ? 'Abrir este día' : 'Cerrar este día'}</button>`}`.s; };
      const cal = calendario($('[data-cal]', el), { elegido: sel, desde: '2000-01-01', dia: (f) => ({ cerrado: cerradoSemanal(f) || n.dias_bloqueados.includes(f), marca: activas.some((r) => r.fecha === f) }), alElegir: (f) => { sel = f; dia(); } });
      dia();
      alTocar(el, '[data-cerrar-dia]', (b) => enviar(b, el, async () => { await PATCH(`/negocios/${n.id}`, { dia: sel }); n.dias_bloqueados = n.dias_bloqueados.includes(sel) ? n.dias_bloqueados.filter((x) => x !== sel) : [...n.dias_bloqueados, sel]; cal.pintar(); dia(); toast(n.dias_bloqueados.includes(sel) ? 'Día cerrado' : 'Día abierto'); }));
      usarOpciones(el); $('#h', el).onsubmit = (e) => { e.preventDefault(); enviar($('#h .btn', el), el, async () => { await PATCH(`/negocios/${n.id}`, { horario: leerHorario(el) }); toast('Horario guardado'); pintar(); }); };
    } };
}

export async function resenas() {
  const n = await gestion();
  return { titulo: 'Reseñas', html: html`${cabecera('Reseñas', { sub: n.resumen.total ? `${n.resumen.promedio.toLocaleString('es-CO')} · ${n.resumen.total} ${n.resumen.total === 1 ? 'visita verificada' : 'visitas verificadas'}` : '' })}<div class="pag" data-escalon>${n.resenas.length ? n.resenas.map((r) => html`<article class="tarj pila"><div class="fila entre"><b>${r.autor}</b>${estrellas(r.estrellas)}</div><span class="gris peq">${cuando(r.creado_en)} · ${r.origen === 'qr' ? 'QR en el lugar' : 'Reserva completada'}</span><p>${r.texto || 'Sin comentario.'}</p>${!r.pago_publicado && html`<span class="est alto">${ic('alto', 'p')}Dice que pagó otro precio</span>`}${r.estado === 'en_apelacion' ? html`<a class="est rev" href="#/negocio/caso/apelacion-${r.apelacion}">${ic('reloj', 'p')}Oculta mientras la revisamos</a>` : r.apelacion ? html`<span class="gris peq">Ya revisamos esta reseña y se mantiene.</span>` : html`<a class="btn rep-sec chico" style="justify-self:end" href="#/negocio/apelar/${r.id}">${ic('bandera', 'p')}Apelar</a>`}</article>`) : vacio('Aún no tienes reseñas', 'Muestra tu QR de visita a quien te compre.', html`<a class="btn" href="#/negocio/qr">Ver mi QR</a>`)}${aviso('Si apelas, la reseña se oculta al público mientras el equipo la revisa.')}</div>` };
}

export async function qr() {
  const { qr: img, token } = await GET(`/negocios/${negocioId()}/qr`);
  return { titulo: 'Mi QR de visita', html: html`${cabecera('Mi QR de visita')}<div class="pag"><div class="tarj centro"><h2>Escanéame y califica tu visita</h2><img src="${img}" alt="Código QR de visita" width="280" height="280"><p class="gris">Vale por 24 horas. Ábrelo de nuevo cada día.</p></div>${aviso('Quien lo escanea puede dejar una sola calificación durante 24 horas. Tú no ves cuál hasta que se publique.')}${estado.catalogo.demo && html`<a class="enlace" href="#/visita?t=${token}">Abrir el enlace en este celular (demostración)</a>`}</div>` };
}

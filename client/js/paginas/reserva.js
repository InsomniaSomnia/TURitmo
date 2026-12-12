import { html, $, $$, t, GET, POST, PATCH, estado, cop, usd, hora, fecha, cuando, personas, wa, recordarReserva, llaveReserva, alTocar, local } from '../nucleo.js';
import { ic, foto, cabecera, chipReserva, aviso, vacio, pasos, campo, opciones, usarOpciones, elegidas, enviar, confirmar, compartir, toast } from '../ui.js';
import { calendario } from '../calendario.js';
import { unidad } from './ficha.js';
import { ir } from '../app.js';

export async function reservar({ params, q }) {
  const [n, dispo] = await Promise.all([GET(`/negocios/${params.id}`), GET(`/negocios/${params.id}/disponibilidad`)]);
  if (n.bloqueo || !n.productos.length) { ir(`#/negocio-ver/${n.id}`, true); return null; }
  const porDia = new Map(dispo.map((d) => [d.fecha, d.franjas]));
  const hayLibre = (f) => porDia.get(f)?.some((x) => x.libre);
  const s = { p: n.productos.find((x) => x.id === Number(q.get('p'))) || n.productos[0], fecha: dispo.find((d) => hayLibre(d.fecha))?.fecha, hora: null, personas: 2, paso: 1 };
  if (n.capacidad) s.personas = Math.min(2, n.capacidad);
  const total = () => (s.p.unidad === 'grupo' ? s.p.precio_cop : s.p.precio_cop * s.personas);
  const cantidad = () => (s.p.unidad === 'unidad' ? t('Cantidad') : s.p.unidad === 'noche' ? t('Noches') : t('Personas'));
  return { titulo: t('Reservar'), pie: true, html: html`${cabecera(t('Reservar'), { sub: n.nombre })}<div class="pag" data-cont></div><div class="pie" data-pie></div>`,
    montar(el) {
      const cont = $('[data-cont]', el), pie = $('[data-pie]', el);
      const pintarPie = () => { pie.innerHTML = html`<div class="pila" style="gap:0"><b class="precio" style="font-size:1.25rem">${cop(total())}</b><span class="gris peq">${t('Se paga en el lugar')}</span></div><button class="btn" data-sigue>${s.paso === 1 ? t('Continuar') : t('Reservar')}</button>`.s; };
      const pintarHoras = () => {
        const fs = porDia.get(s.fecha) || [];
        if (!fs.some((f) => f.hora === s.hora && f.libre)) s.hora = null;
        $('[data-horas]', cont).innerHTML = html`<span class="etq">${s.fecha ? t('Horas libres el {d}', { d: fecha(s.fecha, { weekday: 'long', day: 'numeric', month: 'long' }) }) : t('No hay días libres por ahora')}</span><div class="horas">${fs.map((f) => html`<button type="button" class="op" data-hora="${f.hora}" ${!f.libre && html`disabled`} aria-pressed="${String(f.hora === s.hora)}">${hora(f.hora)}${!f.libre && ` · ${t('lleno')}`}</button>`)}</div>`.s;
      };
      const uno = () => {
        cont.innerHTML = html`${pasos(1, 2)}<div class="campo"><label for="prod">${t('¿Qué quieres reservar?')}</label><select id="prod">${n.productos.map((x) => html`<option value="${x.id}" ${x === s.p && html`selected`}>${x.nombre} · ${cop(x.precio_cop)} ${unidad(x.unidad)}</option>`)}</select></div><div data-cal></div><div class="pila" data-horas data-campo="hora"></div>
          <div class="fila entre"><b data-cant></b><div class="contador"><button type="button" data-n="-1" aria-label="${t('Quitar uno')}">${ic('menos')}</button><output aria-live="polite">${s.personas}</output><button type="button" data-n="1" aria-label="${t('Agregar uno')}">${ic('mas')}</button></div></div>`.s;
        $('[data-cant]', cont).textContent = cantidad();
        calendario($('[data-cal]', cont), { elegido: s.fecha, hasta: dispo.at(-1).fecha, dia: (f) => ({ off: !hayLibre(f), cerrado: porDia.has(f) && !porDia.get(f).length }), alElegir: (f) => { s.fecha = f; pintarHoras(); } });
        $('#prod', cont).onchange = (e) => { s.p = n.productos.find((x) => x.id === Number(e.target.value)); $('[data-cant]', cont).textContent = cantidad(); pintarPie(); };
        pintarHoras(); pintarPie();
      };
      const guardado = local.leer('contacto', {});
      const dos = () => {
        cont.innerHTML = html`<div class="pila g" data-paso>${pasos(2, 2)}<div class="tarj arena fila"><span class="mini">${foto(s.p.foto, n.categoria, { ancho: '72px' })}</span><span class="crece"><b>${s.p.nombre}</b><br>${fecha(s.fecha)} · ${hora(s.hora)} · ${s.personas} ${cantidad().toLowerCase()}</span><button class="enlace peq" data-cambiar>${t('Cambiar')}</button></div>
          ${campo('nombre', t('Tu nombre'), { valor: estado.usuario?.nombre || guardado.nombre || '', auto: 'name', max: 60, ayuda: t('No necesitas cuenta.') })}${campo('celular', t('Tu celular con WhatsApp'), { tipo: 'tel', modo: 'tel', valor: guardado.celular || '', auto: 'tel', max: 20, ayuda: t('Solo para avisarte sobre esta reserva.') })}${campo('nota', t('Nota para el negocio'), { opcional: true, area: true, max: 200, pista: t('Ej.: uno de los platos sin picante') })}
          <label class="acepta" data-campo="consentimiento"><input type="checkbox" id="ok"><span>${t('Autorizo que {n} use mi nombre y celular para esta reserva.', { n: n.nombre })}</span></label></div>`.s;
        $('[data-cambiar]', cont).onclick = () => { s.paso = 1; uno(); };
        pintarPie(); window.scrollTo(0, 0);
      };
      alTocar(cont, '[data-hora]', (b) => { s.hora = b.dataset.hora; $$('[data-hora]', cont).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
      alTocar(cont, '[data-n]', (b) => { s.personas = Math.min(n.capacidad || 20, Math.max(1, s.personas + Number(b.dataset.n))); $('output', cont).textContent = s.personas; pintarPie(); });
      alTocar(pie, '[data-sigue]', (b) => enviar(b, el, async () => {
        if (s.paso === 1) { if (!s.fecha || !s.hora) throw Object.assign(new Error(t('Elige una hora para continuar.')), { campo: 'hora' }); s.paso = 2; dos(); return; }
        const nombre = $('#c-nombre', cont).value, celular = $('#c-celular', cont).value;
        try {
          const r = await POST('/reservas', { product_id: s.p.id, fecha: s.fecha, hora: s.hora, personas: s.personas, nombre, celular, nota: $('#c-nota', cont).value, consentimiento: $('#ok', cont).checked });
          local.poner('contacto', { nombre, celular }); recordarReserva(r.id, r.token); ir(`#/reserva/${r.id}?nueva=1`, true);
        } catch (e) {
          if (e.campo === 'hora') { (await GET(`/negocios/${n.id}/disponibilidad`)).forEach((d) => porDia.set(d.fecha, d.franjas)); s.paso = 1; uno(); }
          throw e;
        }
      }));
      uno();
    } };
}

export async function reserva({ params, q }) {
  const id = Number(params.id);
  if (q.get('t')) { recordarReserva(id, q.get('t')); history.replaceState(null, '', `#/reserva/${id}`); } // el enlace único no se queda en la barra
  const cargar = () => GET(`/reservas/${id}`, llaveReserva(id));
  let r = await cargar(); const nueva = q.get('nueva');
  const TIT = { pendiente: ['Reserva enviada', 'Falta que el negocio la confirme.'], confirmada: ['Reserva confirmada', 'Muestra este código al llegar.'], completada: ['Visita completada', 'Cuéntanos cómo te fue.'], cancelada: ['Reserva cancelada', ''] };
  const NOM = { pendiente: 'Enviada', confirmada: 'Confirmada', completada: 'Completada', cancelada: 'Cancelada' };
  const vista = () => {
    const vivo = ['pendiente', 'confirmada'].includes(r.estado); const ult = r.historial.at(-1);
    return html`<div class="pag" data-escalon>${r.estado === 'cancelada' ? aviso(html`${t('Esta reserva se canceló.')} ${ult.motivo}`, 'r', 'alto') : html`<div class="fila"><span class="check">${ic('check')}</span><div role="status"><h2>${t(TIT[r.estado][0])}</h2><span class="gris">${t(TIT[r.estado][1])}</span></div></div>`}
    ${r.estado === 'pendiente' && aviso(t('Esta pantalla se actualiza sola cuando el negocio responda. También la encuentras en Notificaciones.'))}
    <article class="comp"><div class="fila entre"><div><b class="titulo" style="font-size:1.25rem">TURitmo</b><br><span class="gris peq">${t('Comprobante de reserva')}</span></div><div class="der"><span class="gris peq">N.º</span><br><b class="titulo" style="font-size:1.125rem">${r.codigo}</b></div></div>
      <dl><div><dt>${t('Emitido')}</dt><dd>${cuando(r.creado_en)}</dd></div><div><dt>${t('Estado')}</dt><dd>${chipReserva(r.estado)}</dd></div><div><dt>${t('Cliente')}</dt><dd>${r.cliente}</dd></div><div><dt>${t('Negocio')}</dt><dd>${r.negocio.nombre}<br><span class="gris peq" style="font-weight:400">${r.negocio.punto.nombre}</span></dd></div></dl>
      <div class="pila"><div class="fila entre" style="align-items:flex-start"><span class="crece"><b>${r.producto}</b><br><span class="gris peq">${fecha(r.fecha)} · ${hora(r.hora)} · ${cop(r.precio_cop)} ${unidad(r.unidad)}</span></span><span>× ${r.unidad === 'grupo' ? personas(r.personas) : r.personas}</span></div>${r.nota && html`<p class="peq gris">${t('Nota')}: ${r.nota}</p>`}</div>
      <div class="fila entre corte"><b>${t('Total, se paga en el lugar')}</b><span class="der"><b class="precio" style="font-size:1.375rem">${cop(r.total)}</b><br><span class="gris peq">${usd(r.total)}</span></span></div>
      ${vivo && html`<div class="fila"><img class="qr" src="${r.qr}" alt="${t('Código QR de la reserva {c}', { c: r.codigo })}" width="148" height="148"><div class="pila" style="gap:4px"><b>${t('Tu código de visita')}</b><span class="peq gris">${t('El negocio lo escanea con la cámara de su celular cuando llegues.')}</span></div></div>`}
      <p class="peq gris" style="text-align:center">${t('Sin valor tributario. TURitmo no cobra ni recibe pagos.')}</p></article>
    <section class="pila m no-imp"><h2>${t('Estado')}</h2><ol class="linea">${r.historial.map((h) => html`<li class="si"><i>${ic(h.estado === 'cancelada' ? 'cerrar' : 'check', 'p')}</i><div><b>${t(NOM[h.estado])}</b><br><span class="gris peq">${cuando(h.en)} · ${h.por}</span></div></li>`)}${vivo && html`<li><i></i><div class="gris">${r.estado === 'pendiente' ? t('Confirmación del negocio') : t('Tu visita')}</div></li>`}</ol></section>
    <div class="dos no-imp"><a class="btn sec chico" href="#/mapa?ir=${r.negocio.id}">${ic('ir', 'p')}${t('Cómo llegar')}</a><a class="btn sec chico" href="${wa(r.negocio.whatsapp, `Hola, ${r.negocio.nombre}. Tengo la reserva ${r.codigo} del ${r.fecha} a las ${hora(r.hora)}.`)}" target="_blank" rel="noopener noreferrer">${ic('chat', 'p')}${t('Consultar')}</a></div>
    ${r.ya_califico && aviso(t('Ya calificaste esta visita. Se publica cuando el negocio también califique o pasen 7 días.'), 'v', 'check')}${vivo && html`<button class="enlace peligro no-imp" data-cancelar>${t('Cancelar reserva')}</button>`}</div>`;
  };
  const pie = () => (r.estado === 'completada' && !r.ya_califico ? html`<a class="btn" href="#/calificar/${id}">${ic('estrella')}${t('Calificar visita')}</a>` : html`<button class="btn sec" data-imprimir>${ic('descargar')}${t('Descargar')}</button><button class="btn" data-comp>${ic('compartir')}${t('Compartir')}</button>`);
  return { titulo: `${t('Reserva')} ${r.codigo}`, pie: true, html: html`${cabecera(t('Reserva {c}', { c: r.codigo }), { volver: nueva ? '#/explorar' : true })}<div data-v>${vista()}</div><div class="pie">${pie()}</div>`,
    montar(el) {
      const pintar = () => { $('[data-v]', el).innerHTML = vista().s; $('.pie', el).innerHTML = pie().s; };
      alTocar(el, '[data-imprimir]', () => window.print());
      alTocar(el, '[data-comp]', () => compartir(`${t('Reserva')} ${r.codigo}`, `${location.origin}/${r.enlace}`));
      alTocar(el, '[data-cancelar]', async (b) => { if (await confirmar(t('¿Cancelar la reserva?'), t('El negocio recibirá el aviso y la hora quedará libre.'), t('Sí, cancelar'), true)) enviar(b, el, async () => { await PATCH(`/reservas/${id}`, { estado: 'cancelada' }, llaveReserva(id)); r = await cargar(); pintar(); }); });
      const reloj = setInterval(async () => { if (document.hidden || ['completada', 'cancelada'].includes(r.estado)) return; try { const x = await cargar(); if (x.estado !== r.estado) { r = x; pintar(); toast(t(TIT[r.estado][0])); } } catch { /* se reintenta en la próxima vuelta */ } }, 6000);
      return () => clearInterval(reloj);
    } };
}

// Formulario de calificación, común a reserva completada y QR del lugar.
function formularioCalificar({ negocio, producto, pideNombre, mandar }) {
  let n = 0; const ETQ = ['Buena atención', 'Rico', 'A tiempo', 'Lugar limpio', 'Aprendí algo', 'Volvería'];
  return { titulo: t('Calificar visita'), pie: true, html: html`${cabecera(t('Calificar visita'))}<form class="pag" id="f" novalidate><h2 style="font-size:1.5rem">${t('¿Cómo te fue con {n}?', { n: negocio })}</h2>
    <div class="campo" data-campo="estrellas"><div class="calif" role="radiogroup" aria-label="${t('Estrellas')}">${[1, 2, 3, 4, 5].map((i) => html`<button type="button" role="radio" aria-checked="false" data-e="${i}" aria-label="${t('{n} de 5 estrellas', { n: i })}" data-rebote>${ic('estrella')}</button>`)}</div><span class="fuerte" data-tx>${t('Toca las estrellas')}</span></div>
    <div class="campo" data-campo="pago_publicado"><span class="etq">${t('¿Pagaste el precio publicado?')}</span>${producto && html`<span class="gris peq">${producto}</span>`}${opciones('pago', [['si', t('Sí')], ['no', t('No, fue otro')]])}</div>
    <div class="campo"><span class="etq">${t('Toca lo que aplique')}</span>${opciones('etq', ETQ.map((x) => [x, t(x)]), [], true)}</div>
    ${pideNombre && campo('nombre', t('Tu nombre'), { valor: estado.usuario?.nombre || '', max: 30 })}${campo('texto', t('Tu reseña'), { opcional: true, area: true, max: 400, pista: t('¿Qué le dirías a otra persona?') })}
    ${aviso(t('Calificación ciega: ninguno ve la del otro hasta que ambos califiquen o pasen 7 días. El equipo la revisa antes de publicarla.'), 'a', 'ojo')}</form><div class="pie"><button class="btn" form="f">${t('Enviar calificación')}</button></div>`,
  montar(el) {
    const TX = ['', 'Muy mal', 'Mal', 'Regular', 'Bien', 'Excelente'];
    alTocar(el, '[data-e]', (b) => { n = Number(b.dataset.e); $$('[data-e]', el).forEach((x, i) => { x.classList.toggle('si', i < n); x.setAttribute('aria-checked', i === n - 1); }); $('[data-tx]', el).textContent = `${t('{n} de 5', { n })} · ${t(TX[n])}`; });
    usarOpciones(el);
    $('#f', el).onsubmit = (e) => { e.preventDefault(); enviar($('.pie .btn', el), el, async () => {
      if (!n) throw Object.assign(new Error(t('Elige de 1 a 5 estrellas.')), { campo: 'estrellas' });
      const pago = elegidas(el, 'pago'); if (!pago) throw Object.assign(new Error(t('Cuéntanos si pagaste el precio publicado.')), { campo: 'pago_publicado' });
      const { visible_en, vuelta } = await mandar({ estrellas: n, pago_publicado: pago === 'si', etiquetas: elegidas(el, 'etq'), texto: $('#c-texto', el).value, nombre: $('#c-nombre', el)?.value });
      $('#app').classList.remove('con-pie');
      el.innerHTML = html`<div class="pag"><img class="mascota-g" src="/img/mascota-medio.webp" alt="" width="210" height="217"><h1 tabindex="-1">${t('Gracias por calificar')}</h1><p>${t('Tu calificación de {n} quedó guardada.', { n: negocio })}</p><div class="tarj pila"><span class="est rev">${ic('reloj', 'p')}${t('En espera de la otra calificación')}</span><b>${t('Se publica a más tardar el {f}', { f: fecha(visible_en.slice(0, 10), { day: 'numeric', month: 'long' }) })}</b><p class="gris">${t('Antes, el equipo revisa tu reseña.')}</p></div>
        ${pago === 'no' && html`<div class="tarj roja pila"><p>${t('Si te cobraron más de lo publicado, repórtalo para que el equipo lo revise.')}</p><a class="btn rep-sec" href="${vuelta.replace('negocio-ver', 'reportar')}">${ic('alto')}${t('Reportar cobro')}</a></div>`}<a class="btn" href="#/explorar">${t('Seguir explorando')}</a></div>`.s;
      $('h1', el).focus(); window.scrollTo(0, 0);
    }); };
  } };
}
export async function calificar({ params }) {
  const id = Number(params.id); const r = await GET(`/reservas/${id}`, llaveReserva(id));
  if (r.estado !== 'completada' || r.ya_califico) { ir(`#/reserva/${id}`, true); return null; }
  return formularioCalificar({ negocio: r.negocio.nombre, producto: `${r.producto} · ${cop(r.precio_cop)} ${unidad(r.unidad)}`, mandar: async (d) => ({ ...(await POST('/resenas', { reserva_id: id, ...d }, llaveReserva(id))), vuelta: `#/negocio-ver/${r.negocio.id}` }) });
}
// El turista escaneó el QR que el negocio muestra en el lugar.
export async function visita({ q }) {
  const token = q.get('t'); const clave = `tr:visita:${token?.slice(-24)}`;
  let v = JSON.parse(sessionStorage.getItem(clave) || 'null');
  if (!v) { v = await POST('/visitas/qr', { token }); sessionStorage.setItem(clave, JSON.stringify(v)); }
  return formularioCalificar({ negocio: v.negocio.nombre, pideNombre: true, mandar: async (d) => ({ ...(await POST('/resenas', { visita: v.visita, ...d })), vuelta: `#/negocio-ver/${v.negocio.id}` }) });
}
// El negocio escaneó el QR del comprobante del turista.
export async function verificar({ q }) {
  const token = q.get('t');
  if (!['emprendedor', 'misionero'].includes(estado.usuario?.rol)) {
    return { titulo: t('Código de visita'), html: html`${cabecera(t('Código de visita'))}<div class="pag">${vacio(t('Este código es para el negocio'), t('Muéstralo al llegar. Quien atiende lo escanea con su sesión abierta y tu visita queda completada.'), html`<button class="btn" data-entrar>${t('Soy el negocio: entrar')}</button>`)}</div>`, montar(el) { $('[data-entrar]', el).onclick = () => { sessionStorage.setItem('tr:volver', location.hash); ir('#/acceso'); }; } };
  }
  return { titulo: 'Verificar visita', html: html`${cabecera('Verificar visita', { volver: '#/negocio' })}<div class="pag"><div class="tarj pila m centro"><span class="redondo">${ic('qr')}</span><h2>¿Llegó tu cliente?</h2><p>Al confirmar, la visita queda completada y ambos pueden calificar.</p><button class="btn todo" data-ok>${ic('check')}Sí, completar visita</button></div></div>`,
    montar(el) { $('[data-ok]', el).onclick = (e) => enviar(e.currentTarget, el, async () => { const r = await POST('/visitas/reserva', { token }); el.innerHTML = html`<div class="pag"><div class="centro"><span class="check">${ic('check')}</span><h1>Visita completada</h1><p>${r.cliente} · ${r.producto} · ${r.codigo}</p><a class="btn" href="#/negocio/calificar/${r.id}">Calificar a ${r.cliente.split(' ')[0]}</a><a class="enlace" href="#/negocio">Ir a Mi negocio</a></div></div>`.s; }); } };
}

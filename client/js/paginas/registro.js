import { html, $, $$, POST, PATCH, estado, local, refrescarUsuario, cop, usd, alTocar } from '../nucleo.js';
import { ic, cabecera, campo, aviso, pasos, opciones, usarOpciones, elegidas, enviar, escuchar, usarPrecio, precioEscrito, reducirFoto, vacio, toast } from '../ui.js';
import { elegirPunto } from './mapa.js';
import { ir } from '../app.js';

const mal = (m, campo) => { throw Object.assign(new Error(m), { campo }); };
const HORAS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
export const selHorario = (h) => html`<div class="dos" data-campo="horario"><div class="campo"><label for="abre">Abre</label><select id="abre">${HORAS.map((x) => html`<option ${x === h.abre && html`selected`}>${x}</option>`)}</select></div><div class="campo"><label for="cierra">Cierra</label><select id="cierra">${[...HORAS.slice(1), '23:59'].map((x) => html`<option ${x === h.cierra && html`selected`}>${x}</option>`)}</select></div></div>
  <div class="campo"><span class="etq">Días que no atiende</span>${opciones('cerrado', [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']], h.cerrado, true)}</div>`;
export const leerHorario = (el) => ({ abre: $('#abre', el).value, cierra: $('#cierra', el).value, cerrado: elegidas(el, 'cerrado').map(Number) });

// Formulario de producto: lo usan el registro y la vitrina.
export const formProducto = (categoria, p = {}) => {
  const tipos = Object.entries(estado.catalogo.tipos_producto).filter(([, x]) => x.de.includes(categoria)); const tipo = p.tipo_producto || tipos[0][0];
  const unidad = p.unidad || { paseo_lancha: 'grupo', traslado: 'grupo', noche: 'noche', plato: 'persona', tour: 'persona', servicio_playa: 'persona', bebida: 'persona' }[tipo] || 'unidad';
  return html`<label class="tarj arena fila" style="cursor:pointer"><span class="mini" data-previa>${p.foto ? html`<img class="foto" src="${p.foto.startsWith('u/') ? `/${p.foto}` : `/img/${p.foto}-480.webp`}" alt="">` : html`<span class="sinfoto" style="--c:var(--sl-marca-oscuro)">${ic('camara')}</span>`}</span><span class="crece"><b>Tomar o elegir foto</b><br><span class="gris peq">Opcional · muestra tu producto real</span></span><input type="file" accept="image/*" class="sr" data-foto></label>
  ${campo('nombre-producto', 'Nombre del producto o servicio', { valor: p.nombre || '', max: 60, pista: 'Ej.: Mojarra frita con patacón' })}
  <div class="campo" data-campo="Precio"><label for="precio">Precio único en pesos</label><div class="con-signo"><span>$</span><input id="precio" inputmode="numeric" maxlength="12" value="${p.precio_cop || ''}" autocomplete="off"><em>COP</em></div><span class="ayuda" data-usd>Es el precio que verá el turista.</span></div>
  <div class="campo"><span class="etq">El precio es</span>${opciones('unidad', Object.entries(estado.catalogo.unidades), unidad)}</div>
  <div class="campo"><span class="etq">¿Qué es?</span>${opciones('tipo_producto', tipos.map(([k, x]) => [k, x.nombre]), tipo)}</div>
  ${campo('descripcion', 'Descripción corta', { opcional: true, valor: p.descripcion || '', max: 160, pista: 'Ej.: con arroz con coco y ensalada' })}`;
};
export function usarFormProducto(el) {
  const s = { blob: null }; const pr = $('#precio', el); usarPrecio(pr);
  const ver = () => { const n = precioEscrito(pr.value); $('[data-usd]', el).textContent = n ? `${cop(n)} · ${usd(n)} orientativo` : 'Es el precio que verá el turista.'; }; pr.addEventListener('input', ver); ver();
  $('[data-foto]', el).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { s.blob = await reducirFoto(f); const i = new Image(); i.className = 'foto'; i.alt = ''; i.src = URL.createObjectURL(s.blob); $('[data-previa]', el).replaceChildren(i); } catch (x) { toast(x.message, true); } };
  return { leer() {
    const nombre = $('#c-nombre-producto', el).value.trim(), precio_cop = precioEscrito(pr.value);
    if (nombre.length < 2) mal('Escribe el nombre del producto.', 'nombre-producto');
    if (!precio_cop || precio_cop < 500) mal('Escribe el valor completo en pesos: si son 5 mil, pon 5.000.', 'Precio');
    return { datos: { nombre, precio_cop, unidad: elegidas(el, 'unidad'), tipo_producto: elegidas(el, 'tipo_producto'), descripcion: $('#c-descripcion', el).value.trim() }, blob: s.blob };
  } };
}
export async function subirFotoProducto(negocio, producto, blob) { const { archivo } = await POST(`/negocios/${negocio}/subidas`, blob); await PATCH(`/productos/${producto}`, { foto: archivo }); return archivo; }

let listoInfo = null;
export function registro() {
  const u = estado.usuario, mis = u?.rol === 'misionero';
  if (u && !mis) return { titulo: 'Registrar negocio', html: html`${cabecera('Registrar negocio')}<div class="pag">${u.negocio_id ? vacio('Ya tienes un negocio', 'Puedes agregar todos los productos que quieras en tu vitrina.', html`<a class="btn" href="#/negocio">Ir a Mi negocio</a>`) : vacio('Cierra tu sesión para seguir', 'El negocio necesita su propia cuenta, con celular y clave.', html`<button class="btn" data-sal>Cerrar sesión y registrar</button>`)}</div>`, montar(el) { const b = $('[data-sal]', el); if (b) b.onclick = () => enviar(b, el, async () => { await POST('/auth/logout'); await refrescarUsuario(); ir('#/registro', true); }); } };
  const T = estado.catalogo.tipos;
  const s = { paso: 0, tipo: null, nombre: '', negocio: '', cedula: '', celular: '', pin: '', numeros: {}, capacidad: 6, categoria: 'otros', subtitulo: '', horario: { abre: '09:00', cierra: '18:00', cerrado: [] }, barrio: estado.barrio || 'Playa Azul', tipoPunto: 'local', punto: null, lugarNombre: '', productos: [], ok: false };
  let mapa = null, fp = null;
  const ICONOS = { restaurante: 'comida', guia: 'guias', transportista: 'transporte', embarcacion: 'lanchas', artesano: 'artesania', recuerdos: 'recuerdos', informal: 'otros', empresa: 'hospedaje' };
  const PASOS = [
    { ver: () => html`<img class="mascota-g" style="width:130px" src="/img/mascota-cuerpo.webp" alt="" width="130" height="183"><h2 style="font-size:1.6rem">${mis ? 'Registra a un emprendedor' : 'Crea tu perfil'}</h2><p>Son 7 pasos cortos. No necesitas papeles para empezar.</p>${escuchar('Vamos a crear tu perfil en siete pasos cortos. No necesitas papeles para empezar. Primero, autoriza guardar tus datos.')}
      ${mis && html`<div class="tarj fila"><span class="redondo">${ic('perfil')}</span><span><span class="gris peq">Te registra</span><br><b>${u.nombre} · misionero</b></span></div>`}
      <div class="tarj arena pila"><label class="acepta" data-campo="consentimiento"><input type="checkbox" id="ok" ${s.ok && html`checked`}><span class="fuerte">Autorizo a TURitmo a guardar mis datos${mis ? ` y a que ${u.nombre} maneje mi cuenta conmigo` : ''}.</span></label><p class="peq gris fila" style="align-items:flex-start;gap:8px">${ic('candado', 'p')}<span>Guardamos tu nombre, celular y lugar de atención (Ley 1581 de 2012). De tu cédula solo queda un código cifrado. Tu celular se ve en tu vitrina para que te escriban. Puedes borrar tu cuenta cuando quieras.</span></p></div>`,
      leer: (el) => { s.ok = $('#ok', el).checked; if (!s.ok) mal('Marca la casilla para autorizar y seguir.', 'consentimiento'); } },
    { ver: () => html`<h2>¿Qué tipo de negocio ${mis ? 'tiene' : 'tienes'}?</h2>${escuchar('Escoge el tipo de negocio que más se parece al tuyo.')}<div class="dos" data-campo="tipo">${Object.entries(T).map(([k, x]) => html`<button type="button" class="tarj pila ${s.tipo === k ? 'verde-t' : ''}" data-tipo="${k}" aria-pressed="${String(s.tipo === k)}" style="align-content:start"><span class="redondo">${ic(ICONOS[k])}</span><b>${x.nombre}</b></button>`)}</div>`,
      leer: () => { if (!s.tipo) mal('Escoge un tipo de negocio.', 'tipo'); } },
    { ver: () => html`<h2>¿Cómo ${mis ? 'se llama' : 'te llamas'}?</h2>${escuchar('Escribe tu nombre completo y el nombre de tu negocio. Así te verán los turistas.')}${campo('tu nombre', 'Nombre completo', { valor: s.nombre, max: 60 })}${campo('nombre del negocio', 'Nombre del negocio', { valor: s.negocio, max: 60, ayuda: 'Así lo verán los turistas.' })}${campo('qué ofreces', '¿Qué ofrece, en pocas palabras?', { valor: s.subtitulo, max: 40, pista: 'Ej.: cocina caribeña', opcional: true })}`,
      leer: (el) => { [s.nombre, s.negocio, s.subtitulo] = $$('input', el).map((i) => i.value.trim()); if (s.nombre.length < 3) mal('Escribe el nombre completo.', 'tu nombre'); if (s.negocio.length < 2) mal('Escribe el nombre del negocio.', 'nombre del negocio'); } },
    { ver: () => html`<h2>¿Cuál es ${mis ? 'su' : 'tu'} número de cédula?</h2>${escuchar('Escribe tu número de cédula. No lo guardamos completo: solo queda un código cifrado.')}${campo('cedula', 'Número de cédula', { modo: 'numeric', valor: s.cedula, max: 13 })}${aviso('No guardamos la cédula: solo un código cifrado que nadie puede leer.', 'a', 'candado')}`,
      leer: (el) => { s.cedula = $('input', el).value.replace(/[.\s]/g, ''); if (!/^\d{6,10}$/.test(s.cedula)) mal(`Escribiste ${s.cedula.length} números. La cédula tiene de 6 a 10. Revisa el documento.`, 'cedula'); } },
    { ver: () => html`<h2>${mis ? 'Su' : 'Tu'} celular y ${mis ? 'su' : 'tu'} clave</h2>${escuchar('Escribe tu número de celular y crea una clave de cuatro números. Con ellos entras a la aplicación.')}${campo('celular', 'Número de celular', { tipo: 'tel', modo: 'tel', valor: s.celular, max: 18, ayuda: 'Con este número y la clave entras a la app.' })}${campo('pin', 'Crea una clave de 4 números', { tipo: 'password', modo: 'numeric', valor: s.pin, max: 4, auto: 'new-password', ayuda: mis ? 'Que la escoja la persona. No la digas en voz alta.' : 'Escógela tú y no se la digas a nadie.' })}`,
      leer: (el) => { [s.celular, s.pin] = $$('input', el).map((i) => i.value.replace(/[\s()-]/g, '')); if (!/^(3\d{9}|\+\d{8,15})$/.test(s.celular)) mal('Escribe los 10 números del celular, como 300 123 4567.', 'celular'); if (!/^\d{4}$/.test(s.pin)) mal('La clave tiene 4 números.', 'pin'); if (/^(\d)\1{3}$/.test(s.pin) || ['1234', '4321'].includes(s.pin)) mal('Esa clave es muy fácil de adivinar. Escoge otra.', 'pin'); } },
    { ver: () => html`<h2>Datos del negocio</h2>${escuchar('Cuéntanos tu horario y los datos de tu actividad. Si todavía no tienes los papeles, puedes seguir.')}
      ${s.tipo === 'embarcacion' && html`${campo('Capacidad', 'Capacidad (personas, sin el capitán)', { modo: 'numeric', valor: s.capacidad, max: 2 })}${campo('dimar', 'Número del permiso DIMAR', { valor: s.numeros.dimar || '', max: 20, opcional: true })}`}
      ${s.tipo === 'guia' && html`${campo('tarjeta', 'Número de tarjeta profesional', { valor: s.numeros.tarjeta || '', max: 10, modo: 'numeric', opcional: true, ayuda: 'La expide el Ministerio de Comercio (MinCIT).' })}`}
      ${['guia', 'empresa'].includes(s.tipo) && campo('rnt', 'Número de RNT', { valor: s.numeros.rnt || '', max: 10, modo: 'numeric', opcional: true })}
      ${s.tipo === 'informal' && html`<div class="campo"><span class="etq">¿Qué vende?</span>${opciones('categoria', [['comida', 'Comida o bebidas'], ['recuerdos', 'Recuerdos o artículos'], ['otros', 'Servicios (trenzas, fotos…)']], s.categoria)}</div>`}
      ${selHorario(s.horario)}${T[s.tipo].exige ? aviso(`Puedes registrarte ya. Las reservas se abren cuando registres el número de ${T[s.tipo].exige === 'dimar' ? 'la DIMAR' : 'RNT'}.`) : aviso('No necesitas RUT ni otros papeles para empezar.')}`,
      leer: (el) => { const v = (id) => $(`#c-${id}`, el)?.value.trim(); s.horario = leerHorario(el); if (s.horario.cierra <= s.horario.abre) mal('La hora de cierre va después de la de apertura.', 'horario'); if (s.horario.cerrado.length > 6) mal('Deja al menos un día de atención.'); s.numeros = Object.fromEntries(['dimar', 'tarjeta', 'rnt'].map((k) => [k, v(k)]).filter((x) => x[1])); if (s.tipo === 'embarcacion') { s.capacidad = Number(v('Capacidad')); if (!(s.capacidad >= 1 && s.capacidad <= 60)) mal('Escribe cuántas personas caben, de 1 a 60.', 'Capacidad'); } if (s.tipo === 'informal') s.categoria = elegidas(el, 'categoria'); } },
    { ver: () => html`<h2>¿Dónde ${mis ? 'atiende' : 'atiendes'}?</h2>${escuchar('Escoge el barrio y mueve el mapa hasta que el pin quede en tu lugar de atención.')}<div class="campo"><label for="barrio">Barrio</label><select id="barrio">${estado.catalogo.barrios.map((b) => html`<option ${b.nombre === s.barrio && html`selected`}>${b.nombre}</option>`)}</select></div>${opciones('tipoPunto', [['local', 'Local fijo'], ['zona', 'Punto de encuentro'], ['muelle', 'Muelle o playa']], s.tipoPunto)}
      <div class="campo" data-campo="punto"><span class="etq">Mueve el mapa hasta el lugar</span><div class="mapa-ruta" style="height:240px"><div data-mapa style="position:absolute;inset:0"></div><span class="verde" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-100%);pointer-events:none;z-index:2">${ic('pin', 'lleno pin-fijo')}</span></div></div>${campo('nombre del lugar', '¿Cómo lo reconocen?', { valor: s.lugarNombre, max: 80, pista: 'Ej.: Kiosco 12, frente a la cancha' })}${aviso('Nunca mostramos dónde estás en vivo. Solo este punto fijo.', 'a', 'escudo')}`,
      montar(el) { const centro = () => estado.catalogo.barrios.find((b) => b.nombre === s.barrio); s.punto ||= { lat: centro().lat, lng: centro().lng };
        elegirPunto($('[data-mapa]', el), s.punto, (p) => { s.punto = p; }).then((m) => { mapa = m; }).catch(() => { const c = $('[data-mapa]', el); if (c) c.innerHTML = html`<div class="centro"><p>El mapa no cargó. Usaremos el centro de tu barrio.</p></div>`.s; });
        $('#barrio', el).onchange = (e) => { s.barrio = e.target.value; s.punto = { lat: centro().lat, lng: centro().lng }; mapa?.easeTo({ center: [s.punto.lng, s.punto.lat] }); }; },
      leer: (el) => { s.tipoPunto = elegidas(el, 'tipoPunto'); s.lugarNombre = $('#c-nombre\\ del\\ lugar', el).value.trim(); if (!s.lugarNombre) mal('Escribe cómo reconocen el lugar.', 'nombre del lugar'); } },
    { ver: () => html`<h2>${s.productos.length ? 'Agrega otro producto' : mis ? 'Su primer producto' : 'Tu primer producto'}</h2>${!s.productos.length && escuchar('Toma una foto de tu producto, escribe su nombre y su precio. Un solo precio para todos.')}
      ${s.productos.length > 0 && html`<ul class="pila">${s.productos.map((p, i) => html`<li class="tarj fila"><span class="verde">${ic('check')}</span><span class="crece"><b>${p.datos.nombre}</b><br><span class="gris peq">${cop(p.datos.precio_cop)} ${estado.catalogo.unidades[p.datos.unidad]}</span></span><button type="button" class="ico-btn" data-quitar="${i}" aria-label="Quitar ${p.datos.nombre}">${ic('basura')}</button></li>`)}</ul>`}
      ${formProducto(T[s.tipo].categoria === 'otros' ? s.categoria : T[s.tipo].categoria)}<button type="button" class="btn sec" data-otro>${ic('mas')}Guardar y agregar otro</button>${aviso('Comparamos el precio con otros de la zona. Si está muy por encima, una persona lo revisa y puedes explicar por qué.', 'v', 'escudo')}`,
      montar(el) { fp = usarFormProducto(el); $('[data-otro]', el).onclick = (e) => enviar(e.currentTarget, el, async () => { s.productos.push(fp.leer()); pintar(); toast('Producto agregado'); }); alTocar(el, '[data-quitar]', (b) => { s.productos.splice(Number(b.dataset.quitar), 1); pintar(); }); },
      leer: (el) => { if (!s.productos.length || $('#c-nombre-producto', el).value.trim() || $('#precio', el).value) s.productos.push(fp.leer()); } },
  ];
  let raiz;
  const pintar = () => {
    mapa?.remove(); mapa = null; const p = PASOS[s.paso];
    raiz.innerHTML = html`<header class="cab"><button type="button" class="ico-btn" data-antes aria-label="Volver">${ic('volver')}</button><h1>${s.paso ? `Paso ${s.paso} de 7` : mis ? 'Registro asistido' : 'Registra tu negocio'}${mis && s.nombre && s.paso > 2 ? html`<small>Registrando a ${s.nombre}</small>` : ''}</h1></header><form class="pag" id="f" novalidate data-paso>${s.paso > 0 && pasos(s.paso, 7)}${p.ver()}</form><div class="pie"><button class="btn" form="f">${s.paso === 0 ? 'Empezar' : s.paso === 7 ? `Publicar ${mis ? 'su' : 'mi'} vitrina` : 'Siguiente'}</button></div>`.s;
    const f = $('#f', raiz); p.montar?.(f); window.scrollTo(0, 0);
    f.onsubmit = (e) => { e.preventDefault(); enviar($('.pie .btn', raiz), f, async () => { p.leer(f); if (s.paso < 7) { s.paso++; pintar(); return; } await publicar(); }); };
    $('[data-antes]', raiz).onclick = async () => { if (s.paso) { s.paso--; pintar(); } else history.length > 1 ? history.back() : ir('#/'); };
  };
  async function publicar() {
    let r;
    try {
      r = await POST('/negocios', { consentimiento: true, tipo_actor: s.tipo, nombre: s.nombre, negocio: s.negocio, subtitulo: s.subtitulo, cedula: s.cedula, celular: s.celular, pin: s.pin, numeros: s.numeros, capacidad: s.capacidad, categoria: s.categoria, horario: s.horario, barrio: s.barrio, puntos: [{ nombre: s.lugarNombre, tipo: s.tipoPunto, ...s.punto }], productos: s.productos.map((p) => p.datos) });
    } catch (e) { // vuelve al paso que tiene el problema
      const del = { celular: 4, pin: 4, cedula: 3, punto: 6, numero: 5, horario: 5 }[e.campo]; if (del) { s.paso = del; pintar(); } throw e;
    }
    let fallas = 0;
    for (const [i, p] of s.productos.entries()) if (p.blob) await subirFotoProducto(r.negocio_id, r.productos[i], p.blob).then((archivo) => (i === 0 ? PATCH(`/negocios/${r.negocio_id}`, { foto: archivo }) : null)).catch(() => { fallas++; });
    if (mis) { estado.negocioActivo = { id: r.negocio_id, nombre: s.negocio, dueno: s.nombre }; local.poner('negocioActivo', estado.negocioActivo); }
    await refrescarUsuario(); listoInfo = { negocio: s.negocio, barrio: s.barrio, id: r.negocio_id }; s.cedula = ''; s.pin = '';
    if (fallas) toast('Algunas fotos no subieron. Puedes agregarlas en tu vitrina.', true);
    ir('#/registro-listo', true);
  }
  return { titulo: 'Registrar negocio', pie: true, html: html`<div data-raiz></div>`, montar(el) {
    raiz = $('[data-raiz]', el); usarOpciones(el); alTocar(el, '[data-tipo]', (b) => { s.tipo = b.dataset.tipo; $$('[data-tipo]', el).forEach((x) => { const si = x === b; x.classList.toggle('verde-t', si); x.setAttribute('aria-pressed', si); }); }); pintar();
    return () => mapa?.remove();
  } };
}
export function listo() {
  if (!listoInfo) { ir('#/negocio', true); return null; }
  return { titulo: 'Vitrina publicada', pie: true, html: html`<div class="pag" data-escalon style="padding-top:40px"><img class="mascota-g" src="/img/mascota-medio.webp" alt="" width="210" height="217"><h1 style="text-align:center">La vitrina está publicada</h1><p style="text-align:center">${listoInfo.negocio} ya aparece en Explorar y en el Mapa para turistas cerca de ${listoInfo.barrio}.</p><a class="tarj fila" href="#/negocio-ver/${listoInfo.id}"><span class="redondo">${ic('negocio')}</span><span class="crece"><b>Ver como turista</b><br><span class="gris peq">Así se ve la vitrina</span></span>${ic('sigue')}</a><a class="tarj fila" href="#/negocio/formalizacion"><span class="redondo">${ic('escudo')}</span><span class="crece"><b>Camino a la formalidad</b><br><span class="gris peq">Paso a paso y cuando quieras. No es obligatorio para estar en la app.</span></span>${ic('sigue')}</a></div><div class="pie"><a class="btn" href="#/negocio">Ir a Mi negocio</a></div>` };
}

import { html, $, $$, t, POST, estado, local, refrescarUsuario, pedirUbicacion, ponerIdioma, alTocar } from '../nucleo.js';
import { ic, foto, cabecera, campo, enviar, tabs, usarTabs, toast, aviso } from '../ui.js';
import { ir } from '../app.js';

const G = html`<span aria-hidden="true" class="titulo" style="font-size:1.2rem">G</span>`;
export const destino = () => ({ admin: '#/admin', emprendedor: '#/negocio', misionero: '#/negocio' }[estado.usuario?.rol] || '#/explorar');

export const bienvenida = () => ({ titulo: t('Bienvenida'), html: html`<section class="portada"><div class="fondo">${foto('carrito-frutas-cartagena', 'comida', { ya: true })}</div>
  <div class="marca-t">TURitmo<br><span class="sello">${t('Foto ilustrativa')}</span></div>
  <div class="cont" data-escalon><img class="mascota" src="/img/mascota-cuerpo.webp" alt="${t('La mascota de TURitmo saluda con sombrero vueltiao')}" width="116" height="163">
    <h1>${t('Come, pasea y compra directo al barrio')}</h1><p>${t('Precios publicados, sin comisiones y cerca de ti.')}</p>
    <a class="btn" href="#/idioma">${t('Explorar sin cuenta')} ${ic('sigue')}</a>
    <a class="btn claro" href="#/acceso">${ic('correo')}${t('Continuar con correo o celular')}</a>
    <p class="centro" style="padding:0;display:block">${t('¿Tienes un negocio?')} <a class="enlace" href="#/registro">${t('Regístralo gratis')}</a></p></div></section>` });

const IDIOMAS = [['es', 'Español', 'Colombia'], ['en', 'English', 'Inglés'], ['pt', 'Português', 'Portugués'], ['fr', 'Français', 'Francés'], ['de', 'Deutsch', 'Alemán'], ['it', 'Italiano', 'Italiano']];
export const listaIdiomas = () => html`<div class="pila m" role="radiogroup" aria-label="${t('Idioma')}">${IDIOMAS.map(([id, n, s]) => { const listo = id === 'es' || id === 'en'; const si = estado.idioma === id; return html`<button type="button" role="radio" aria-checked="${String(si)}" data-idioma="${id}" class="tarj fila ${si ? 'verde-t' : ''}" ${!listo && html`disabled style="opacity:.75"`}><span class="crece"><b>${n}</b><br><span class="gris peq">${s}</span></span>${listo ? si && ic('check') : html`<span class="est nada">Próximamente</span>`}</button>`; })}</div>`;
export const usarIdiomas = (el, despues) => alTocar(el, '[data-idioma]', async (b) => { await ponerIdioma(b.dataset.idioma); $('#nav').dataset.firma = ''; despues(); });
export const idioma = () => ({ titulo: t('Elige tu idioma'), pie: true, html: html`${cabecera(t('Elige tu idioma'))}<div class="pag" data-escalon><p class="gris">${t('Puedes cambiarlo después en Configuración.')}</p>${listaIdiomas()}</div><div class="pie"><a class="btn" href="#/ubicacion">${t('Continuar')}</a></div>`,
  montar: (el) => usarIdiomas(el, () => ir('#/idioma', true)) });

export const ubicacion = () => ({ titulo: t('Ubicación'), html: html`<section class="portada"><div class="fondo">${foto('atardecer-bahia-cartagena', 'otros', { ya: true })}</div><div class="marca-t">TURitmo<br><span class="sello">${t('Foto ilustrativa')}</span></div>
  <div class="cont" data-escalon><span class="redondo">${ic('pin')}</span><h1>${t('¿Te mostramos lo que está cerca?')}</h1><p>${t('Usamos tu ubicación solo para ordenar por cercanía. No guardamos tu recorrido.')}</p>
  <button class="btn" data-gps>${ic('pin')}${t('Usar mi ubicación')}</button><a class="btn claro" href="#/barrio">${t('Elegir barrio o Malecón')}</a><a class="enlace" href="#/">${t('Volver')}</a></div></section>`,
montar(el) {
  $('[data-gps]', el).onclick = async (e) => { e.currentTarget.disabled = true; try { await pedirUbicacion(); local.poner('visto', true); ir('#/explorar'); } catch (x) { toast(x.message, true); ir('#/barrio'); } };
} });

export const barrio = () => ({ titulo: t('Elegir barrio o Malecón'), pie: true, html: html`${cabecera(t('Elegir barrio o Malecón'))}<div class="pag"><h2 style="font-size:1.6rem">${t('¿Desde dónde quieres explorar?')}</h2>
  <div class="pila m" role="radiogroup" aria-label="${t('Barrio')}" data-escalon>${estado.catalogo.barrios.map((b) => html`<button type="button" class="tarj fila" role="radio" data-barrio="${b.nombre}"><span class="redondo">${ic(b.zona === 'Malecón' ? 'ruta' : 'pin')}</span><span class="crece"><b>${b.nombre}</b><br><span class="gris peq">${b.nota} · ${t('{n} lugares', { n: b.lugares })}</span></span><span data-marca></span></button>`)}</div></div>
  <div class="pie"><button class="btn" data-ver></button></div>`,
montar(el) {
  let sel = estado.barrio || 'Playa Azul';
  const ver = () => { $$('[data-barrio]', el).forEach((b) => { const si = b.dataset.barrio === sel; b.classList.toggle('verde-t', si); b.setAttribute('aria-checked', si); $('[data-marca]', b).innerHTML = si ? ic('check').s : ''; }); $('[data-ver]', el).textContent = t('Ver lo cercano a {b}', { b: sel }); };
  alTocar(el, '[data-barrio]', (b) => { sel = b.dataset.barrio; ver(); });
  $('[data-ver]', el).onclick = () => { estado.gps = null; estado.barrio = sel; local.poner('barrio', sel); local.poner('visto', true); ir('#/explorar'); };
  ver();
} });

export function acceso({ q }) {
  const crea = q.get('crear') === '1';
  const entrar = html`<form class="pila g" data-paso novalidate>${campo('usuario', t('Correo o celular'), { pista: 'nombre@correo.com', auto: 'username' })}${campo('clave', t('Contraseña o clave de 4 números'), { tipo: 'password', auto: 'current-password', max: 72 })}<button class="btn todo">${t('Entrar')}</button></form>`;
  const nuevo = html`<form class="pila g" data-paso novalidate>${campo('nombre', t('Tu nombre'), { auto: 'name', max: 60 })}${campo('correo', t('Correo'), { tipo: 'email', auto: 'email' })}${campo('clave', t('Crea una contraseña'), { tipo: 'password', auto: 'new-password', ayuda: t('Mínimo 8 caracteres.'), max: 72 })}
    <label class="acepta" data-campo="consentimiento"><input type="checkbox" name="consentimiento"><span>${t('Autorizo el tratamiento de mis datos para usar TURitmo (Ley 1581 de 2012). Puedo borrar mi cuenta cuando quiera.')}</span></label><button class="btn todo">${t('Crear cuenta')}</button></form>`;
  const DEMO = [['turista', 'Laura · turista', 'perfil'], ['emprendedor', 'Eneida · cocina', 'comida'], ['emprendedor2', 'Wilmer · lancha', 'lanchas'], ['misionero', 'Carlos · misionero', 'aliados'], ['admin', 'Administración', 'escudo']];
  return { titulo: t('Entrar'), html: html`${cabecera(t('Entrar'), { volver: '#/' })}<div class="pag">${tabs([['entrar', t('Iniciar sesión')], ['crear', t('Crear cuenta')]], crea ? 'crear' : 'entrar', t('Entrar'))}<div data-form></div>
    <button class="btn claro" disabled>${G}${t('Continuar con Google')} · Próximamente</button><a class="enlace" href="#/explorar">${t('Explorar sin cuenta')}</a>
    ${estado.catalogo.demo && html`<section class="tarj arena pila m"><h2>${t('Probar la demostración')}</h2><p class="gris peq">${t('Cuentas ficticias. Entra con un toque.')}</p><div class="ops">${DEMO.map(([r, x, i]) => html`<button class="chip" data-demo="${r}">${ic(i, 'p')}${x}</button>`)}</div></section>`}</div>`,
  montar(el) {
    const cont = $('[data-form]', el);
    const poner = (cual) => {
      cont.innerHTML = (cual === 'crear' ? nuevo : entrar).s;
      const f = $('form', cont);
      f.onsubmit = (e) => { e.preventDefault(); enviar($('button.btn', f), f, async () => {
        const d = Object.fromEntries(new FormData(f));
        if (cual === 'crear') await POST('/auth/registro', { nombre: d.nombre, email: d.correo, clave: d.clave, consentimiento: d.consentimiento === 'on' });
        else await POST('/auth/login', { usuario: d.usuario, clave: d.clave });
        await listo();
      }); };
    };
    const listo = async () => { estado.negocioActivo = null; local.poner('negocioActivo', null); local.poner('visto', true); await refrescarUsuario(); const v = sessionStorage.getItem('tr:volver'); sessionStorage.removeItem('tr:volver'); ir(v || destino()); };
    usarTabs(el, poner); poner(crea ? 'crear' : 'entrar');
    alTocar(el, '[data-demo]', (b) => enviar(b, el, async () => { await POST('/auth/demo', { rol: b.dataset.demo }); await listo(); }));
  } };
}

export const crear = () => ({ titulo: t('Crear cuenta'), html: html`${cabecera(t('Crear cuenta'))}<div class="pag" data-escalon><h2 style="font-size:1.6rem">${t('¿Cómo vas a usar la app?')}</h2>
  <a class="tarj fila" href="#/acceso?crear=1"><span class="redondo">${ic('perfil')}</span><span class="crece"><b>${t('Soy turista')}</b><br><span class="gris">${t('Explorar, reservar y calificar.')}</span></span>${ic('sigue')}</a>
  <a class="tarj fila verde-t" href="#/registro"><span class="redondo">${ic('negocio')}</span><span class="crece"><b>${t('Tengo un negocio')}</b><br><span class="gris">${t('Recibir reservas, organizar mi agenda y conectar con aliados.')}</span></span>${ic('sigue')}</a>
  ${aviso(t('¿Te acompaña un misionero? Puede registrarte desde su celular, con tu permiso.'))}</div>` });

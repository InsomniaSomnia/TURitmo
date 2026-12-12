// Aviso de cercanía: solo funciona con la app abierta. Un aviso en segundo plano exige una app nativa.
import { html, estado, t, local, pedirUbicacion } from './nucleo.js';
import { dialogo, ic } from './ui.js';
import { feed, filaNegocio } from './paginas/explorar.js';

let ultimo = 0;
export async function avisarCercania(simulado) {
  const d = await feed({ max_min: 5, abierto: !simulado, limite: 3 });
  if (!d.items.length || document.querySelector('dialog[open]')) return false;
  ultimo = Date.now();
  dialogo(html`${simulado && html`<span class="est info">${ic('info', 'p')}${t('Simulación')}</span>`}<h2>${t('Cerca de ti: {n} lugares a 5 minutos o menos', { n: d.total })}</h2>${filaNegocio(d.items[0])}<div class="dos"><button class="btn sec" data-cerrar>${t('Ahora no')}</button><a class="btn" href="#/cerca" data-cerrar>${t('Ver los {n}', { n: d.total })}</a></div><p class="gris peq">${t('El aviso sale solo con TURitmo abierto. Avisar con la app cerrada queda para una versión nativa.')}</p>`, { clase: 'arriba', titulo: t('Cerca de ti') });
  return true;
}
export function vigilar() {
  setInterval(async () => {
    const turista = !estado.usuario || estado.usuario.rol === 'turista';
    if (document.hidden || !turista || !estado.gps || !local.leer('avisosCerca', false) || Date.now() - ultimo < 1800000) return;
    if (!/^#\/(explorar|mapa)/.test(location.hash)) return; // no interrumpe una reserva
    try { await pedirUbicacion(); await avisarCercania(false); } catch { /* sin señal: se intenta en la próxima vuelta */ }
  }, 60000);
}

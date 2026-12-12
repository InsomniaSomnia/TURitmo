import { html, $, t, fecha, hoy, alTocar } from './nucleo.js';
import { ic } from './ui.js';

// dia(f) → { off, cerrado, marca }. Semana de lunes a domingo, como en Colombia.
export function calendario(el, { elegido, dia, alElegir, desde = hoy(), hasta }) {
  let mes = (elegido || hoy()).slice(0, 7);
  const mover = (n) => { const [a, m] = mes.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const pintar = () => {
    const [a, m] = mes.split('-').map(Number);
    const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
    const vacios = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7;
    el.innerHTML = html`<div class="tarj cal"><div class="mes"><button type="button" class="ico-btn" data-mes="-1" ${mes <= desde.slice(0, 7) && html`disabled style="opacity:.3"`} aria-label="${t('Mes anterior')}">${ic('volver')}</button><h2 class="inicial" aria-live="polite">${fecha(`${mes}-01`, { month: 'long', year: 'numeric' })}</h2><button type="button" class="ico-btn" data-mes="1" ${hasta && mes >= hasta.slice(0, 7) && html`disabled style="opacity:.3"`} aria-label="${t('Mes siguiente')}">${ic('sigue')}</button></div>
      <div class="rej">${[4, 5, 6, 7, 8, 9, 10].map((d) => html`<span aria-hidden="true">${fecha(`2026-01-${String(d + 1).padStart(2, '0')}`, { weekday: 'narrow' })}</span>`)}${Array.from({ length: vacios }, () => html`<span></span>`)}${Array.from({ length: total }, (_, i) => {
        const f = `${mes}-${String(i + 1).padStart(2, '0')}`; const x = dia(f);
        return html`<button type="button" data-dia="${f}" class="${f === hoy() ? 'hoy' : ''} ${x.cerrado ? 'cerr' : ''} ${x.marca ? 'res' : ''}" ${x.off && html`disabled`} aria-pressed="${String(f === elegido)}" aria-label="${fecha(f, { weekday: 'long', day: 'numeric', month: 'long' })}${x.cerrado ? `, ${t('cerrado')}` : ''}${x.marca ? `, ${t('con reservas')}` : ''}">${i + 1}</button>`;
      })}</div><div class="fila envuelve peq gris" style="gap:4px 14px"><span>◯ ${t('Hoy')}</span><span>● ${t('Elegido')}</span><span><s>15</s> ${t('Cerrado')}</span></div></div>`.s;
  };
  alTocar(el, '[data-mes]', (b) => { mes = mover(Number(b.dataset.mes)); pintar(); });
  alTocar(el, '[data-dia]', (b) => { elegido = b.dataset.dia; pintar(); $(`[data-dia="${elegido}"]`, el)?.focus({ preventScroll: true }); alElegir(elegido); });
  pintar();
  return { pintar };
}

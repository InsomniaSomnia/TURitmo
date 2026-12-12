// Reglas de producto sin efectos secundarios: son las que cubren las pruebas.
import { PRECIO, ZONA_HORARIA, TIPOS_ACTOR, DIAS_CIEGA, pasosDe } from './config.js';

export const DIA_MS = 86400000;

export function distanciaM(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
export const minutosAPie = (m) => Math.max(1, Math.round(m / 80));

// Distancia al punto de atención más cercano del negocio.
export function cercania(negocio, origen) {
  return negocio.puntos
    .map((punto) => ({ punto, metros: distanciaM(origen, punto) }))
    .sort((a, b) => a.metros - b.metros)[0];
}
// Único criterio de orden del feed: la distancia. El id solo desempata para que la paginación sea estable.
export function ordenarPorCercania(negocios, origen) {
  return negocios.map((negocio) => ({ negocio, ...cercania(negocio, origen) }))
    .sort((a, b) => a.metros - b.metros || a.negocio.id - b.negocio.id);
}

export function mediana(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function evaluarPrecio(precio, comparables) {
  if (comparables.length < PRECIO.minComparables) return { estado: 'sin_comparacion', razon: null, mediana: null };
  const med = mediana(comparables);
  const razon = precio / med;
  const estado = razon <= PRECIO.justo ? 'justo' : razon <= PRECIO.alto ? 'alto' : 'en_revision';
  return { estado, razon: Math.round(razon * 100) / 100, mediana: med };
}

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export function ahoraLocal(d = new Date()) {
  const p = Object.fromEntries(partes.formatToParts(d).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
export const diaSemana = (fecha) => new Date(`${fecha}T12:00:00Z`).getUTCDay();
export const sumarDias = (fecha, n) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);

export function atiende(negocio, fecha) {
  return !negocio.horario.cerrado.includes(diaSemana(fecha)) && !(negocio.dias_bloqueados || []).includes(fecha);
}
export function abiertoAhora(negocio, d = new Date()) {
  const { fecha, hora } = ahoraLocal(d);
  return atiende(negocio, fecha) && hora >= negocio.horario.abre && hora < negocio.horario.cierra;
}
export function franjas(negocio, fecha, reservas, d = new Date()) {
  const ya = ahoraLocal(d);
  if (fecha < ya.fecha || !atiende(negocio, fecha)) return [];
  const ocupadas = new Set(reservas
    .filter((r) => r.business_id === negocio.id && r.fecha === fecha && ['pendiente', 'confirmada'].includes(r.estado))
    .map((r) => r.hora));
  const salida = [];
  for (let h = Math.ceil(minutos(negocio.horario.abre) / 60); h * 60 < minutos(negocio.horario.cierra); h++) {
    const hora = `${String(h).padStart(2, '0')}:00`;
    if (fecha === ya.fecha && hora <= ya.hora) continue;
    salida.push({ hora, libre: !ocupadas.has(hora) });
  }
  return salida;
}
const minutos = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

// Guías, agencias y alojamiento exigen RNT; embarcaciones exigen DIMAR.
export function bloqueoReserva(negocio) {
  const exige = TIPOS_ACTOR[negocio.tipo_actor].exige;
  if (exige === 'rnt' && !negocio.rnt_numero) return { exige, mensaje: 'Le falta registrar el número de RNT.' };
  if (exige === 'dimar' && !negocio.dimar_numero) return { exige, mensaje: 'Le faltan los permisos de la DIMAR.' };
  return null;
}
export function formalizacion(negocio) {
  const pasos = pasosDe(negocio.tipo_actor).map((p) => ({ ...p, estado: p.id === 'app' ? 'hecho' : negocio.pasos?.[p.id] || 'pendiente' }));
  const hechos = pasos.filter((p) => p.estado === 'hecho').length;
  const enMarcha = hechos > 1 || pasos.some((p) => p.estado === 'en_tramite') || bloqueoReserva(negocio);
  return {
    pasos, hechos, total: pasos.length, porcentaje: Math.round((hechos / pasos.length) * 100),
    estado: hechos === pasos.length ? 'formal' : enMarcha ? 'en_formalizacion' : 'digital',
  };
}

// Calificación ciega: una reseña ya moderada se publica si la otra parte calificó o si pasaron 7 días.
export function publicarListas(db, ahora = Date.now()) {
  const listas = db.resenas.filter((r) => r.estado === 'oculta_hasta_publicar'
    && (ahora >= Date.parse(r.visible_en) || db.calificaciones_cliente.some((c) => r.reserva_id && c.reserva_id === r.reserva_id)));
  for (const r of listas) { r.estado = 'publicada'; r.publicada_en = new Date(ahora).toISOString(); }
  return listas;
}
export const vencimientoCiega = (ahora = Date.now()) => new Date(ahora + DIAS_CIEGA * DIA_MS).toISOString();

// Recorrido a pie: empieza en el punto más al norte y sigue siempre al más cercano.
export function ordenarRecorrido(negocios) {
  const quedan = [...negocios].sort((a, b) => b.puntos[0].lat - a.puntos[0].lat);
  const ruta = quedan.splice(0, 1);
  while (quedan.length) {
    const ultimo = ruta.at(-1).puntos[0];
    quedan.sort((a, b) => distanciaM(ultimo, a.puntos[0]) - distanciaM(ultimo, b.puntos[0]));
    ruta.push(quedan.shift());
  }
  return ruta;
}

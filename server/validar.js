// Validación de entrada en la frontera de la API.
export class ErrorHTTP extends Error {
  constructor(estado, mensaje, campo) { super(mensaje); this.estado = estado; this.campo = campo; }
}
export const fallar = (estado, mensaje, campo) => { throw new ErrorHTTP(estado, mensaje, campo); };

export function texto(v, campo, { min = 1, max = 120 } = {}) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) fallar(400, min === 1 ? `Falta ${campo}.` : `${campo}: escribe al menos ${min} letras.`, campo);
  if (s.length > max) fallar(400, `${campo}: máximo ${max} letras.`, campo);
  return s;
}
export const opcional = (v, campo, max = 300) => (v == null || v === '' ? '' : texto(v, campo, { max }));
export function entero(v, campo, min, max) {
  const n = typeof v === 'number' ? v : Number.NaN;
  if (!Number.isInteger(n) || n < min || n > max) fallar(400, `${campo}: debe ser un número entre ${min.toLocaleString('es-CO')} y ${max.toLocaleString('es-CO')}.`, campo);
  return n;
}
export function uno(v, campo, opciones) {
  if (!opciones.includes(v)) fallar(400, `${campo}: opción no válida.`, campo);
  return v;
}
export function lista(v, campo, max) {
  if (!Array.isArray(v) || v.length > max) fallar(400, `${campo}: lista no válida.`, campo);
  return v;
}
export function correo(v) {
  const s = texto(v, 'correo', { max: 120 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) fallar(400, 'Revisa el correo: debe parecerse a nombre@correo.com.', 'correo');
  return s;
}
// 10 números de Colombia, o + y el código de otro país.
export function celular(v) {
  const s = String(v ?? '').replace(/[\s()-]/g, '');
  if (!/^3\d{9}$/.test(s) && !/^\+\d{8,15}$/.test(s)) fallar(400, 'Escribe los 10 números de tu celular, como 300 123 4567. Si es de otro país, empieza con + y su código.', 'celular');
  return s;
}
export function cedula(v) {
  const s = String(v ?? '').replace(/[.\s]/g, '');
  if (!/^\d{6,10}$/.test(s)) fallar(400, 'La cédula tiene de 6 a 10 números. Revisa el documento.', 'cedula');
  return s;
}
export function fecha(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) fallar(400, 'Elige una fecha válida.', 'fecha');
  return v;
}
// Caja que cubre Cartagena, La Boquilla, Barú e islas cercanas.
export function punto(p) {
  const lat = Number(p?.lat), lng = Number(p?.lng);
  if (!(lat > 9.9 && lat < 10.9 && lng > -76 && lng < -75.2)) fallar(400, 'Marca un lugar dentro de Cartagena.', 'punto');
  return { nombre: texto(p.nombre, 'nombre del lugar', { max: 80 }), tipo: uno(p.tipo, 'tipo de lugar', ['local', 'zona', 'muelle']), lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}
export function horario(h) {
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!hhmm.test(h?.abre) || !hhmm.test(h?.cierra) || h.cierra <= h.abre) fallar(400, 'Revisa el horario: la hora de cierre va después de la de apertura.', 'horario');
  const cerrado = [...new Set(lista(h.cerrado ?? [], 'días cerrados', 6))];
  cerrado.forEach((d) => entero(d, 'día cerrado', 0, 6));
  return { abre: h.abre, cierra: h.cierra, cerrado };
}

// Plantillas seguras, API, estado local, idioma y formatos.
class Crudo { constructor(s) { this.s = s; } toString() { return this.s; } }
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const valor = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(valor).join('') : v instanceof Crudo ? v.s : escapar(v));
// Todo lo que se interpola se escapa: así un nombre de negocio nunca puede inyectar HTML.
export const html = (partes, ...vs) => new Crudo(partes.reduce((s, p, i) => s + valor(vs[i - 1]) + p));
export const crudo = (s) => new Crudo(s);

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const alTocar = (el, sel, fn) => el.addEventListener('click', (e) => { const b = e.target.closest(sel); if (b && el.contains(b) && !b.disabled) fn(b, e); });

// ---------- Estado en este dispositivo ----------
const leer = (k, x) => { try { return JSON.parse(localStorage.getItem(`tr:${k}`)) ?? x; } catch { return x; } };
export const local = { leer, poner(k, v) { try { localStorage.setItem(`tr:${k}`, JSON.stringify(v)); } catch { /* almacenamiento bloqueado: la app sigue */ } } };
export const estado = {
  usuario: null, catalogo: null,
  idioma: leer('idioma', 'es'),
  barrio: leer('barrio', null),
  gps: null, // la ubicación exacta solo vive en memoria
  negocioActivo: leer('negocioActivo', null), // negocio que gestiona el misionero
};
export const origen = () => (estado.gps ? { lat: estado.gps.lat, lng: estado.gps.lng } : { barrio: estado.barrio || 'Playa Azul' });
export const lugar = () => (estado.gps ? t('tu ubicación') : estado.barrio || 'Playa Azul');
export const coords = () => estado.gps || estado.catalogo.barrios.find((b) => b.nombre === (estado.barrio || 'Playa Azul'));
export const negocioId = () => estado.usuario?.negocio_id ?? (estado.usuario?.rol === 'misionero' ? estado.negocioActivo?.id : null);

export function pedirUbicacion() {
  return new Promise((ok, mal) => {
    if (!navigator.geolocation) return mal(new Error(t('Este navegador no comparte la ubicación. Elige un barrio.')));
    navigator.geolocation.getCurrentPosition(({ coords: c }) => {
      const lejos = Math.hypot(c.latitude - 10.43, c.longitude + 75.53) > 0.6;
      if (lejos) return mal(new Error(t('Parece que no estás en Cartagena. Elige un barrio para ver lo que hay.')));
      estado.gps = { lat: c.latitude, lng: c.longitude };
      ok(estado.gps);
    }, () => mal(new Error(t('No pudimos usar tu ubicación. Elige un barrio y seguimos.'))), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });
}

// ---------- API ----------
export async function api(metodo, ruta, cuerpo, cabeceras = {}) {
  const binario = cuerpo instanceof Blob;
  let r;
  try {
    r = await fetch(`/api${ruta}`, { method: metodo, credentials: 'same-origin',
      headers: { 'X-TURitmo': '1', ...(cuerpo && { 'Content-Type': binario ? cuerpo.type : 'application/json' }), ...cabeceras },
      body: cuerpo ? (binario ? cuerpo : JSON.stringify(cuerpo)) : undefined });
  } catch { throw Object.assign(new Error(t('No hay conexión. Revisa tu internet e intenta otra vez.')), { sinRed: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || t('Algo falló. Intenta otra vez.')), { estado: r.status, campo: d.campo });
  return d;
}
export const GET = (r, c) => api('GET', r, undefined, c);
export const POST = (r, b, c) => api('POST', r, b ?? {}, c);
export const PATCH = (r, b, c) => api('PATCH', r, b, c);
export async function refrescarUsuario() { estado.usuario = (await GET('/yo')).usuario; return estado.usuario; }

export const misReservas = () => leer('reservas', []);
export const llaveReserva = (id) => { const r = misReservas().find((x) => x.id === Number(id)); return r ? { 'X-Reserva': r.token } : {}; };
export function recordarReserva(id, token) { local.poner('reservas', [{ id, token }, ...misReservas().filter((r) => r.id !== id)].slice(0, 50)); }

// ---------- Idioma ----------
let EN = {};
export async function ponerIdioma(i) {
  if (i === 'en') EN = (await import('./en.js')).default;
  estado.idioma = i; local.poner('idioma', i); document.documentElement.lang = i;
}
// El texto en español es la clave. Si falta la traducción, se ve en español.
export function t(texto, datos) {
  const s = (estado.idioma === 'en' && EN[texto]) || texto;
  return datos ? s.replace(/\{(\w+)\}/g, (_, k) => datos[k] ?? '') : s;
}

// ---------- Formatos ----------
const loc = () => (estado.idioma === 'en' ? 'en-US' : 'es-CO');
export const cop = (n) => `$${Math.round(n).toLocaleString('es-CO')}`;
export const usd = (n) => `≈ US$${Math.max(1, Math.round(n / 3900))}`; // tasa orientativa supuesta: 1 US$ = 3.900 COP
export const hora = (h) => { const [a, b] = h.split(':').map(Number); return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}`; };
export const fecha = (f, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(loc(), { ...o, timeZone: 'UTC' }).format(new Date(`${f}T12:00:00Z`)).replace(/\./g, '');
export const cuando = (iso) => new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(new Date(iso));
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
export const caminando = (min, m) => (min <= 60 ? t('{n} min a pie', { n: min }) : t('a {n} km', { n: (m / 1000).toLocaleString(loc(), { maximumFractionDigits: 1 }) }));
export const personas = (n) => (n === 1 ? t('1 persona') : t('{n} personas', { n }));
export const iniciales = (s) => s.split(/\s+/).filter((w) => w.length > 2 || /^\d/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || s.slice(0, 2).toUpperCase();

// WhatsApp: los negocios de ejemplo no tienen número, para no escribirle a una persona real.
export const wa = (numero, texto) => `https://wa.me/${numero ? (numero.startsWith('+') ? numero.slice(1) : `57${numero}`) : ''}?text=${encodeURIComponent(texto)}`;

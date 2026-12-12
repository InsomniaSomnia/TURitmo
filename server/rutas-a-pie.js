// Ruta a pie real con OSRM (servidor de FOSSGIS, sin clave, máximo 1 petición por segundo).
const BASE = process.env.OSRM_URL || 'https://routing.openstreetmap.de/routed-foot';
let cola = Promise.resolve();

// puntos: [{lat,lng}]. Devuelve null si el servicio no responde; la interfaz dibuja entonces una línea directa.
// shortcut: cola en memoria de 1 petición por segundo; usar un OSRM propio si hay muchos usuarios a la vez.
let pendientes = 0;
export function rutaAPie(puntos) {
  if (process.env.NODE_ENV === 'test' || pendientes > 8) return Promise.resolve(null);
  pendientes++;
  const tarea = cola.then(async () => {
    try {
      // Cuatro decimales (unos 11 m): no se envía la posición exacta de nadie.
      const coords = puntos.map((p) => `${p.lng.toFixed(4)},${p.lat.toFixed(4)}`).join(';');
      const r = await fetch(`${BASE}/route/v1/foot/${coords}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(6000) });
      const ruta = (await r.json()).routes?.[0];
      return ruta ? { metros: Math.round(ruta.distance), linea: ruta.geometry.coordinates, tramos: ruta.legs.map((l) => Math.round(l.distance)) } : null;
    } catch { return null; } finally { pendientes--; }
  });
  cola = tarea.then(() => new Promise((ok) => setTimeout(ok, 1050)));
  return tarea;
}

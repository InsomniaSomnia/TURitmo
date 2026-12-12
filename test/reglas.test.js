import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPorCercania, evaluarPrecio, franjas, minutosAPie, publicarListas, ahoraLocal, sumarDias } from '../server/reglas.js';

const n = (id, lat, extra = {}) => ({ id, puntos: [{ lat, lng: -75.5 }], ...extra });

test('el feed se ordena solo por distancia, aunque otro tenga mejor reputación', () => {
  const orden = ordenarPorCercania([n(1, 10.48, { estrellas: 5, formal: true }), n(2, 10.461), n(3, 10.47)], { lat: 10.46, lng: -75.5 });
  assert.deepEqual(orden.map((x) => x.negocio.id), [2, 3, 1]);
});
test('usa el punto de atención más cercano del negocio', () => {
  const dos = { id: 1, puntos: [{ lat: 10.5, lng: -75.5 }, { lat: 10.4601, lng: -75.5 }] };
  assert.ok(ordenarPorCercania([dos], { lat: 10.46, lng: -75.5 })[0].metros < 20);
});
test('umbrales de precio: 1,20 es justo, 1,50 es alto y más pasa a revisión', () => {
  const c = [10000, 10000, 10000];
  assert.equal(evaluarPrecio(12000, c).estado, 'justo');
  assert.equal(evaluarPrecio(12001, c).estado, 'alto');
  assert.equal(evaluarPrecio(15000, c).estado, 'alto');
  assert.equal(evaluarPrecio(15001, c).estado, 'en_revision');
  assert.equal(evaluarPrecio(99999, [1, 2]).estado, 'sin_comparacion');
  assert.equal(evaluarPrecio(10, [10, 20, 30, 40]).mediana, 25);
});
test('minutos a pie: 80 m por minuto, mínimo 1', () => { assert.equal(minutosAPie(240), 3); assert.equal(minutosAPie(5), 1); });
test('franjas: ocultan lo pasado, lo ocupado y los días cerrados', () => {
  const b = { id: 1, horario: { abre: '09:30', cierra: '12:00', cerrado: [1] }, dias_bloqueados: [] };
  const sabado10am = new Date('2026-12-12T15:05:00Z'); // 10:05 en Cartagena
  assert.deepEqual(franjas(b, '2026-12-12', [], sabado10am).map((f) => f.hora), ['11:00']);
  assert.deepEqual(franjas(b, '2026-12-13', [{ business_id: 1, fecha: '2026-12-13', hora: '10:00', estado: 'pendiente' }], sabado10am), [{ hora: '10:00', libre: false }, { hora: '11:00', libre: true }]);
  assert.deepEqual(franjas(b, '2026-12-14', [], sabado10am), []);
  assert.deepEqual(franjas({ ...b, dias_bloqueados: ['2026-12-13'] }, '2026-12-13', [], sabado10am), []);
});
test('calificación ciega: se publica si ambos califican o a los 7 días', () => {
  const t = Date.now();
  const db = { calificaciones_cliente: [{ reserva_id: 1 }], resenas: [
    { id: 1, reserva_id: 1, estado: 'oculta_hasta_publicar', visible_en: new Date(t + 1e8).toISOString() },
    { id: 2, reserva_id: 2, estado: 'oculta_hasta_publicar', visible_en: new Date(t + 1e8).toISOString() },
    { id: 3, reserva_id: 3, estado: 'oculta_hasta_publicar', visible_en: new Date(t - 1).toISOString() },
    { id: 4, reserva_id: 1, estado: 'en_moderacion', visible_en: new Date(t - 1).toISOString() }] };
  assert.deepEqual(publicarListas(db, t).map((r) => r.id), [1, 3]);
});
test('la fecha local es la de Cartagena, no la del servidor', () => {
  assert.equal(ahoraLocal(new Date('2026-12-13T03:00:00Z')).fecha, '2026-12-12');
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
});

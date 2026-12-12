// Almacén en un archivo JSON. Todo vive en memoria y cada cambio se escribe de forma atómica.
// shortcut: un solo proceso y reescritura completa; pasar a SQL cuando haya miles de registros o varias instancias.
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { crearSemilla } from './semilla.js';

export const DATA = path.resolve(process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)));
export const SUBIDAS = path.join(DATA, 'uploads');

export function abrirAlmacen(archivo = path.join(DATA, 'db.json'), semilla = crearSemilla) {
  if (archivo) fs.mkdirSync(path.dirname(archivo), { recursive: true });
  // Si el archivo existe pero está dañado, se falla al arrancar: nunca se pisan datos reales con la semilla.
  const existe = archivo && fs.existsSync(archivo);
  const db = existe ? JSON.parse(fs.readFileSync(archivo, 'utf8')) : semilla();
  db.secreto ||= crypto.randomBytes(32).toString('hex');
  const almacen = {
    db,
    guardar() {
      if (!archivo) return;
      const tmp = `${archivo}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(db, null, 1), { mode: 0o600 });
      fs.renameSync(tmp, archivo);
    },
    nuevoId(coleccion) {
      db.seq[coleccion] = Math.max(db.seq[coleccion] || 0, ...db[coleccion].map((x) => x.id)) + 1;
      return db.seq[coleccion];
    },
  };
  if (!existe) almacen.guardar();
  return almacen;
}

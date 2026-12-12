// npm run demo:reset → aparta el archivo de datos; al arrancar de nuevo se crea la semilla. Detén antes el servidor.
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from './store.js';
const f = path.join(DATA, 'db.json');
if (fs.existsSync(f)) { const copia = path.join(DATA, `db.respaldo-${Date.now()}.tmp`); fs.renameSync(f, copia); console.log('Copia guardada en', copia); }
console.log('Listo. Ejecuta npm start para crear los datos de ejemplo.');

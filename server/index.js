import fs from 'node:fs';
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const { crearApp } = await import('./app.js');
const { abrirAlmacen } = await import('./store.js');
const puerto = Number(process.env.PORT) || 3000;
const almacen = abrirAlmacen();
crearApp(almacen).listen(puerto, () => {
  console.log(`TURitmo listo en http://localhost:${puerto}`);
  // Calcula las rutas a pie desde ya, para que la primera persona no espere.
  for (const r of almacen.db.rutas) fetch(`http://localhost:${puerto}/api/rutas/${r.id}`).catch(() => {});
});

import fs from 'node:fs';
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const { crearApp } = await import('./app.js');
const { abrirAlmacen } = await import('./store.js');
const puerto = Number(process.env.PORT) || 3000;
crearApp(abrirAlmacen()).listen(puerto, () => console.log(`TURitmo listo en http://localhost:${puerto}`));

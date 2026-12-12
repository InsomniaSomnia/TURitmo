# Guion de la demo (3 minutos)

**Antes de empezar:** detén el servidor, ejecuta `npm run demo:reset` y arráncalo. Usa dos celulares (o dos navegadores distintos): **A** es el turista, sin cuenta; **B** es el negocio. Si el público abre el mapa por primera vez, dale unos segundos para descargar.

| Tiempo | Dispositivo | Qué hacer | Qué decir |
|---|---|---|---|
| 0:00 | A | Abrir → **Explorar sin cuenta** → barrio **Playa Azul** | «Sin registro. “Para ti” recomienda lo que tienes más cerca: nadie paga por salir de primero.» |
| 0:20 | A | Tocar **Descubrir**, deslizar dos negocios y tocar **Mapa**. Elegir **Ceviches de Rafa** → **Cómo llegar a pie** | «Mapa 3D con el camino a pie por calles reales.» |
| 0:45 | A | Abrir **Cocina de Doña Eneida** (precio justo) → **Reservar** → día, hora, nombre y celular | «Un solo precio, comparado con la zona. Se paga allá, sin comisión.» |
| 1:10 | B | **Entrar → Probar la demostración → Eneida**. Reservas → **Confirmar** | «A Eneida le llega y confirma con un toque.» La pantalla de A cambia sola en unos segundos |
| 1:25 | B | Escanear con la cámara el QR de A → **Sí, completar visita** → calificar | «El código prueba que la visita ocurrió.» |
| 1:40 | A | **Calificar visita** → 5 estrellas | «Ninguno ve la nota del otro hasta que ambos califican.» |
| 1:55 | B | Salir y entrar como **Carlos, misionero** → **Registrar emprendedor**, mostrar los dos primeros pasos y el botón **Escuchar** | «Si no maneja apps, un misionero lo registra y la app le lee cada paso.» |
| 2:20 | B | Entrar como **Wilmer, lancha** → **Registrar el número** de la DIMAR | «Sin permiso tiene vitrina, pero no reservas. Al registrarlo, se abren.» |
| 2:35 | B | Entrar a **Administración** → resolver la apelación → **Indicadores** | «Las personas deciden los casos difíciles, y la ciudad obtiene datos por barrio.» |
| 2:55 | — | Cierre | «TURitmo: directo al barrio, a precio justo.» |

**Si algo falla**
- El mapa no carga: sigue en **Explorar**; la lista no depende del mapa.
- La cámara no lee el QR: en B, Reservas → Próximas → **Ya vino** (solo si ya es la hora de la reserva).
- Con un solo equipo: usa una ventana normal y otra de incógnito.

**Para el escaneo del QR:** si corre en local, arranca con `PUBLIC_URL=http://<IP-del-computador>:3000` para que el otro celular abra la dirección correcta.

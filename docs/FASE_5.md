# Fase 5 — Reservas, SQL complementario y despliegue

## Qué se agregó

- `supabase/migrations/202607190002_polleria_complemento.sql` (ejecutar **después** de la fase 1, una sola vez):
  bucket público `fotos` (solo administración sube), límite de 5 pedidos pendientes y 3 reservas vigentes
  por persona, `cancel_my_order`, `update_my_profile`, `admin_list_users`, `set_user_role`,
  `admin_summary` (ventas del día, pedidos activos, reservas de hoy, top 5) y
  `reservation_availability` (cupos libres por horario).
- `/reservas`: fecha, personas, horarios con cupo en vivo, comentario, lista de mis reservas y cancelación.
- `/delivery`: botón Cancelar pedido (solo pendiente sin pago validado) y actualización en tiempo real.
- `vercel.json`, `Dockerfile` y `.dockerignore` para el despliegue.

## Probar

1. SQL Editor → pega y ejecuta el archivo `...0002_polleria_complemento.sql`.
2. En Database → Replication verifica que `orders` y `reservations` estén en `supabase_realtime`.
3. `pnpm dev`, entra con un cliente de prueba y abre `/reservas`.
4. Elige mañana y 30 personas: reserva a las 19:00. Con otra cuenta, 11 personas a las 19:00 no debe
   estar disponible; 10 sí. El horario 20:30 sigue libre (una reserva puede empezar cuando otra termina).
5. Cancela la reserva: el horario vuelve a quedar libre.
6. Crea un pedido en `/delivery` y cancélalo mientras esté pendiente.
7. Cambia el estado del pedido desde el SQL Editor con otra cuenta de administrador: la lista del cliente
   se actualiza sola.

## Ejecutar en tu PC (según el PDF)

```powershell
copy .env.example .env.local     # completa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
pnpm install --frozen-lockfile
pnpm dev                         # http://localhost:5173
```

Si falta `.env.local`, la app usa la conexión de Make; si pones solo una de las dos variables, avisa del error.

## Producción en Vercel

```powershell
npm install -g vercel
vercel login
vercel                 # primera vez: Create a new project
vercel --prod
```

En Vercel → Settings → Environment Variables agrega las dos variables `VITE_...`. Luego en Supabase →
Authentication → URL Configuration agrega la URL de Vercel como Site URL y `https://TU_APP.vercel.app/cuenta`
y `/restablecer` como Redirect URLs. `vercel.json` ya redirige las rutas al `index.html`.

## Servidores distribuidos (Docker)

```powershell
docker build -t polleria --build-arg VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co --build-arg VITE_SUPABASE_ANON_KEY=TU_CLAVE_PUBLICA .
docker run -p 8080:80 polleria
```

La imagen sirve la app con Nginx; puede ejecutarse en una máquina virtual o en la nube (por ejemplo AWS)
con el mismo comando. La base de datos sigue siendo un único Supabase compartido por todos.

## Pendiente (siguiente fase: paneles)

Cocina, repartidor y administración todavía son pantallas de acceso. Falta: gestión de pedidos y reservas,
CRUD de carta y zonas, asignación de repartidores, validación de comprobantes, asignación de roles y
resumen. El SQL de esta fase ya trae las funciones que necesitan.

## Diseño (pollito, dibujos y fondo)

- `src/components/Art.tsx`: pollito mascota propio (`Mascot`) y un dibujo por plato (`ProductArt`).
  El dibujo se elige por el nombre del plato y, si no coincide, por su categoría.
- Si un producto tiene `photo_url`, la carta muestra la foto y no el dibujo.
- `src/index.css` (al final): fondo `.pollitos-bg`, tarjeta de portada `.hero-card`, insignias de estado.
- El login ya no depende de la foto del Supabase de Make (que no existe en tu proyecto).
- La mascota es un diseño original; no es la de ninguna marca existente.

# Fase 6 — Paneles de cocina, reparto y administración

## Qué incluye
- `/cocina` (cocina y administrador): pedidos confirmados y en preparación, con productos, notas y minutos
  de espera. Botón "Empezar a preparar". Se actualiza solo (Realtime).
- `/repartidor` (repartidor y administrador): solo los pedidos asignados a esa persona. Dirección, teléfono,
  mapa, qué cobrar, y botones "Salí a entregar" y "Marcar como entregado".
- `/administracion` (solo administrador), con seis secciones:
  1. Resumen: ventas del día, pedidos de hoy, pedidos activos, reservas de hoy, más vendidos.
  2. Pedidos: filtros, ver comprobante (enlace firmado de 60 s), validar pago, asignar repartidor,
     confirmar, salida a reparto, entregado y cancelar.
  3. Reservas: confirmar, marcar atendida y cancelar.
  4. Carta: crear, editar, ocultar y borrar productos (con foto opcional) y categorías.
  5. Local: horario, aforo y duración de reservas; zonas de delivery y su costo.
  6. Usuarios: dar rol de cocina, repartidor o administrador por correo.
- Toda la seguridad sigue en la base de datos (RLS y funciones). Ocultar botones no reemplaza eso.

## Primer paso obligatorio: crear tu administrador
Solo un administrador puede dar roles, así que el primero se asigna desde el SQL Editor de Supabase
(cambia el correo por el tuyo, que ya debe estar registrado):

```sql
update public.profiles set role = 'administrador'
where id = (select id from auth.users where email = 'TU_CORREO@gmail.com');
```

Cierra sesión, vuelve a entrar y abre `/administracion`.

## Cómo probar el recorrido completo
Usa tres cuentas de prueba (cliente, cocina, repartidor) y tu administrador.
1. Administrador → Usuarios: busca las cuentas de prueba y dale a una el rol Cocina y a otra Repartidor.
   Esas personas deben cerrar sesión y volver a entrar.
2. Cliente → Carta → Delivery: crea un pedido con **Yape**, sube una captura (JPG/PNG).
3. Administrador → Pedidos: "Ver comprobante" abre la imagen. Pulsa "Validar pago" y luego "Confirmar".
   (Con contraentrega se confirma directo.)
4. Cocina (`/cocina`): el pedido aparece solo. Pulsa "Empezar a preparar".
5. Administrador → Pedidos: asigna el repartidor y pulsa "Salió a reparto".
6. Repartidor (`/repartidor`): ve solo ese pedido. Pulsa "Marcar como entregado".
7. Cliente (`/delivery`): ve cada cambio de estado sin recargar.
8. Administrador → Resumen: ventas y pedidos del día actualizados.
9. Reservas: el cliente reserva; el administrador la confirma y la marca atendida.
10. Carta: sube una foto a un producto y comprueba que reemplaza al dibujo en `/carta`.

Seguridad a comprobar: el repartidor B no ve pedidos del repartidor A; un cliente que abra
`/administracion` ve "Acceso restringido"; cocina no puede asignar repartidores ni validar pagos.

## Límites conocidos
- No se probó contra tu Supabase real ni con Realtime en vivo; sí contra respuestas simuladas, comprobando
  las llamadas que se envían. Las reglas del SQL se probaron aparte en PostgreSQL local.
- Para una tienda real hacen falta además: protección anti-bots (CAPTCHA), SMTP propio, aviso de
  privacidad y una política de retención de datos.

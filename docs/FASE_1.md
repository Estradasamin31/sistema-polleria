# Fase 1 — Base de datos de la pollería

## Alcance y estado

Supabase está conectado a Make. Este entregable agrega una migración SQL completa
y datos de ejemplo; **no implica que el SQL ya se haya ejecutado en tu proyecto**.
La aplicación visual y el inicio de sesión todavía no se han implementado.
No se modifican los archivos de conexión generados por Make.

Fases siguientes: autenticación → carta → delivery → reservas → panel.
Cada fase tendrá instrucciones de prueba antes de continuar.

## Estructura actual

```text
src/                         Aplicación React + Vite existente
supabase/
  migrations/
    202607190001_polleria.sql Esquema, RPC, RLS, Storage, Realtime y ejemplos
  functions/server/          Integración generada por Make (no modificada)
utils/supabase/               Configuración generada por Make (no modificada)
docs/
  FASE_1.md                  Configuración y pruebas de esta fase
```

## Configurar Supabase desde Windows

1. Crea o selecciona un proyecto de desarrollo en Supabase.
2. Abre **SQL Editor → New query**.
3. Copia el contenido completo de `supabase/migrations/202607190001_polleria.sql`.
4. Ejecuta **Run**. Es una migración inicial: ejecútala **una sola vez** en un
   proyecto que no tenga estas tablas. Está envuelta en una transacción.
5. En **Table Editor**, comprueba las nueve tablas de `public`, seis categorías,
   siete productos, tres zonas y una fila en `business_settings`.
6. En **Storage**, comprueba que `payment-receipts` sea privado, admita imágenes
   JPEG/PNG/WebP y tenga un límite de 5 MB.
7. En la configuración de Realtime, comprueba que `orders` y `reservations`
   pertenezcan a `supabase_realtime`.

Para preparar el proyecto local en PowerShell, instala Node.js 22 LTS y pnpm:

```powershell
npm install --global pnpm
cd C:\ruta\a\tu\proyecto
pnpm install --frozen-lockfile
pnpm dev
```

En Figma Make el servidor ya está iniciado: **no inicies otro**.
La aplicación base sigue vacía hasta las fases de interfaz.

En la fase de autenticación se conectará el cliente a variables de entorno.
Para ejecución local se usará un `.env.local` ignorado por Git:

```dotenv
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_CLAVE_PUBLICA_ANON_O_PUBLISHABLE
```

Estas variables son públicas por diseño; RLS protege los datos. Nunca uses
`service_role` ni claves secretas con prefijo `VITE_`, ni las pegues en el chat.
Esta fase no necesita claves privadas.

## Reglas implementadas

- Nuevas cuentas reciben siempre `cliente`, independientemente de sus metadatos.
- El cliente no puede actualizar su rol. Los roles se asignan desde SQL Editor
  por un operador de confianza, nunca mediante el navegador.
- Carta pública. CRUD de categorías, productos y zonas exclusivo de administración.
  Una categoría/producto/zona referenciada no puede borrarse: desactiva productos
  o zonas y conserva el histórico.
- Pedidos e ítems se insertan únicamente con `create_order`. Solo recibe productos,
  cantidades y notas; precios, envío, subtotal y total se calculan en PostgreSQL.
- `manage_order` controla transiciones, asignación a repartidores y validación de
  comprobantes. Cocina pasa de confirmado a preparación; cada repartidor solo
  accede a sus pedidos y los pasa a en camino/entregado. Administración gestiona
  el flujo y puede cancelar pedidos no terminales.
- Los pagos Yape/Plin requieren un comprobante registrado y validación administrativa
  antes de confirmar. La validación es humana: no verifica movimientos bancarios.
- Comprobantes en `payment-receipts/<usuario UUID>/<pedido UUID>/<archivo>`.
  Primero subir con `upsert: false`; después insertar `order_id` y `object_path`
  en `payment_receipts`. No hay permisos de reemplazo o borrado para clientes.
  Solo propietario y administrador pueden leer; usar descargas autenticadas o URL
  firmada de corta duración, nunca URL pública.
- Reservas de 90 minutos, 12:00–23:00, 40 personas de aforo, hasta 90 días.
  Valores modificables por administración en `business_settings`.
  Intervalos semiabiertos: una reserva puede empezar justo cuando termina otra.
  Se bloquea la configuración durante cada creación para serializar solicitudes
  concurrentes y evitar sobrerreservas, y se calcula el pico de ocupación.
- `timestamptz` almacena instantes; las reglas comerciales usan explícitamente
  `America/Lima`. El cliente deberá formatear con esa zona y enviar ISO con `-05:00`.
- Realtime publica pedidos y reservas; cada suscriptor necesita sesión y permiso
  SELECT. Cocina no tiene acceso a comprobantes ni reservas ajenas.

## Pruebas antes de pasar a autenticación

Usa **un proyecto de pruebas**, nunca cuentas reales. El SQL Editor normalmente
ejecuta como `postgres` y omite RLS: ver filas desde allí no prueba el aislamiento.

### 1. Revisar instalación

```sql
select tablename, rowsecurity from pg_tables where schemaname = 'public'
  and tablename in ('profiles','categories','products','delivery_zones',
    'business_settings','orders','order_items','reservations','payment_receipts');
-- Nueve filas y rowsecurity = true.
select count(*) from public.products; -- 7
select id, public, file_size_limit from storage.buckets where id = 'payment-receipts';
-- public = false; file_size_limit = 5242880.
```

### 2. Crear usuarios de prueba

Desde **Authentication → Users → Add user**, crea dos clientes, cocina,
repartidor y administrador con correos de prueba. Copia sus UUID.
Verifica que todos nazcan con `role = 'cliente'`, y asigna roles desde SQL Editor:

```sql
-- Sustituye los UUID por valores reales de tus usuarios.
update public.profiles set role = 'administrador' where id = '<UUID_ADMIN>';
update public.profiles set role = 'cocina' where id = '<UUID_COCINA>';
update public.profiles set role = 'repartidor' where id = '<UUID_REPARTIDOR>';
```

### 3. Pedido y total calculado

Sustituye el UUID; el bloque termina con rollback para no dejar pedidos de prueba.
No ejecutes literalmente los marcadores `<...>`.

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '<UUID_CLIENTE_1>', true);
select public.create_order(
  'Cliente de prueba','999888777','Av. Prueba 123','Puerta azul',
  (select id from public.delivery_zones where name = 'Zona cercana'),
  'contraentrega',
  jsonb_build_array(jsonb_build_object(
    'product_id',(select id from public.products where name = '1/4 de pollo a la brasa'),
    'quantity',2,'note','Sin ensalada','price',0.01
  ))
);
select subtotal, delivery_fee, total from public.orders;
-- 47.80, 5.00, 52.80: se ignora el precio manipulado.
rollback;
```

Repite con cantidad 0, producto inexistente o zona inactiva: debe fallar sin
guardar pedidos parciales. Si una prueba provoca un error, ejecuta `rollback;`
antes de iniciar la siguiente.

### 4. Aislamiento y roles

Guarda un pedido de prueba con `commit` en lugar de `rollback`.
Repite el bloque de impersonación anterior con otro UUID y ejecuta estas
operaciones por separado:

- Cliente 2: `select * from public.orders` no muestra el pedido del cliente 1.
- Cliente 1: `update public.profiles set role = 'administrador' where id = auth.uid()`
  falla por permisos; también fallan INSERT/UPDATE directos en pedidos y reservas.
- Cocina: ve pedidos, pero `manage_order` rechaza asignar repartidores o validar pagos.
- Repartidor: no ve pedidos sin asignar ni los asignados a otro repartidor.
- Admin: confirma contraentrega, pasa a preparación y asigna al repartidor.
  Este puede cambiar a en camino y entregado; no puede reabrir un pedido entregado.

### 5. Reservas y concurrencia

Como cliente autenticado mediante el bloque anterior:

```sql
select public.create_reservation(
  ((now() at time zone 'America/Lima')::date + 1 + time '19:00')
    at time zone 'America/Lima', 30, 'Prueba de aforo'
);
```

Guarda esta reserva. Otra de 11 personas para el mismo intervalo debe fallar;
otra de 10 debe funcionar. A las 11:00, a las 22:00 (terminaría después del cierre)
o en el pasado debe fallar. Comprueba también intervalos parcialmente solapados.
En dos pestañas SQL, solicita simultáneamente dos reservas de 30 personas para
un mismo horario libre: solo una debe completarse. Finaliza las transacciones
con `commit` para liberar bloqueos.

El cliente puede llamar `set_reservation_status(id, 'cancelada')` sobre su reserva
futura; no sobre la de otro usuario ni sobre una ya atendida.

### 6. Storage y Realtime

Las pruebas de subida y de eventos con sesión real se completarán al implementar
autenticación y delivery. No se consideran verificadas con solo instalar el SQL.
Prueba entonces que el cliente 2 no puede descargar el comprobante del cliente 1,
que las URL públicas no funcionan y que un repartidor no recibe pedidos ajenos.

## Límites de esta entrega

No incluye aún pantallas, sesión, subida de imágenes, suscripciones ni resumen
de ventas. No se ha ejecutado automáticamente contra la base remota.
La migración compiló en PostgreSQL local mediante PGlite y pasó 20 comprobaciones:
lectura anónima de carta, roles, precios, aislamiento de clientes y repartidores,
permisos de escritura, transiciones, validación de pagos, capacidad, horario y
cancelación de reservas, entre otras. Las tablas de Auth y Storage se simularon
para esa comprobación; esto no verifica los servicios remotos, la entrega de
eventos Realtime, las subidas reales ni las solicitudes concurrentes.
Antes de producción hace falta validar estas pruebas en Supabase, controlar abuso
(rate limiting/CAPTCHA), definir retención y borrado de datos y revisar permisos
con las cuentas reales. Make no está destinado a almacenar datos personales
sensibles: utiliza únicamente datos ficticios en esta etapa.

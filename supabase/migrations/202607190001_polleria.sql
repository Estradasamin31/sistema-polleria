-- Fase 1. Ejecutar una vez en un proyecto Supabase nuevo.
begin;
set local timezone = 'America/Lima';

create type public.app_role as enum ('cliente', 'cocina', 'repartidor', 'administrador');
create type public.order_status as enum ('pendiente', 'confirmado', 'en preparación', 'en camino', 'entregado', 'cancelado');
create type public.reservation_status as enum ('pendiente', 'confirmada', 'atendida', 'cancelada');
create type public.payment_method as enum ('contraentrega', 'yape', 'plin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'cliente',
  display_name text not null default '',
  created_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  position integer not null default 0
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  price numeric(10,2) not null check (price > 0),
  photo_url text,
  available boolean not null default true
);
create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  fee numeric(10,2) not null check (fee >= 0),
  active boolean not null default true
);
create table public.business_settings (
  id boolean primary key default true check (id),
  opens_at time not null default '12:00',
  closes_at time not null default '23:00',
  capacity integer not null default 40 check (capacity > 0),
  slot_minutes integer not null default 90 check (slot_minutes between 15 and 240),
  check (closes_at > opens_at)
);
insert into public.business_settings default values;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  courier_id uuid references public.profiles(id),
  customer_name text not null,
  phone text not null check (phone ~ '^9[0-9]{8}$'),
  address text not null,
  reference text not null default '',
  zone_id uuid not null references public.delivery_zones(id),
  payment_method public.payment_method not null,
  payment_verified boolean not null default false,
  status public.order_status not null default 'pendiente',
  subtotal numeric(12,2) not null check (subtotal > 0),
  delivery_fee numeric(10,2) not null check (delivery_fee >= 0),
  total numeric(12,2) generated always as (subtotal + delivery_fee) stored,
  created_at timestamptz not null default now()
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity between 1 and 50),
  unit_price numeric(10,2) not null check (unit_price > 0),
  note text not null default '' check (length(note) <= 500)
);
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  people integer not null check (people between 1 and 40),
  comment text not null default '' check (length(comment) <= 1000),
  status public.reservation_status not null default 'pendiente',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id),
  object_path text not null unique,
  created_at timestamptz not null default now()
);
create index orders_customer_idx on public.orders(customer_id, created_at desc);
create index orders_courier_idx on public.orders(courier_id, status);
create index orders_created_idx on public.orders(created_at);
create index order_items_order_idx on public.order_items(order_id);
create index reservations_customer_idx on public.reservations(customer_id);
create index reservations_interval_idx on public.reservations(starts_at, ends_at)
  where status in ('pendiente', 'confirmada');

-- No leer roles desde metadata editable por el cliente.
create function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create function public.create_customer_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 120));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.create_customer_profile();
insert into public.profiles(id)
select id from auth.users on conflict do nothing;

-- Los importes enviados por el navegador nunca se utilizan.
create function public.create_order(
  p_name text, p_phone text, p_address text, p_reference text,
  p_zone uuid, p_payment public.payment_method, p_items jsonb
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_fee numeric; v_total numeric := 0; v_item jsonb;
  v_product public.products; v_quantity integer;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para pedir'; end if;
  if public.current_app_role() not in ('cliente','administrador') then
    raise exception 'Solo clientes o administración pueden crear pedidos';
  end if;
  if length(trim(coalesce(p_name,''))) not between 2 and 120
    or coalesce(p_phone,'') !~ '^9[0-9]{8}$'
    or length(trim(coalesce(p_address,''))) not between 5 and 300
    or length(coalesce(p_reference,'')) > 500 or p_payment is null then
    raise exception 'Datos de entrega inválidos';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Carrito inválido';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'El carrito debe tener entre 1 y 100 líneas';
  end if;
  select fee into v_fee from public.delivery_zones where id = p_zone and active for share;
  if not found then raise exception 'Zona no disponible'; end if;
  -- Orden estable de bloqueos; evita cambios de precio durante la transacción.
  perform id from public.products
    where id in (select (x->>'product_id')::uuid from jsonb_array_elements(p_items) x)
    order by id for share;
  for v_item in select value from jsonb_array_elements(p_items) loop
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and available;
    v_quantity := (v_item->>'quantity')::integer;
    if not found or v_quantity is null or v_quantity not between 1 and 50
      or length(coalesce(v_item->>'note','')) > 500 then
      raise exception 'Producto, cantidad o nota inválidos';
    end if;
    v_total := v_total + v_product.price * v_quantity;
  end loop;
  insert into public.orders(id, customer_id, customer_name, phone, address, reference,
    zone_id, payment_method, subtotal, delivery_fee)
  values (v_id, auth.uid(), trim(p_name), p_phone, trim(p_address), coalesce(p_reference,''),
    p_zone, p_payment, v_total, v_fee);
  insert into public.order_items(order_id, product_id, product_name, quantity, unit_price, note)
  select v_id, p.id, p.name, (x->>'quantity')::integer, p.price, coalesce(x->>'note','')
  from jsonb_array_elements(p_items) x
  join public.products p on p.id = (x->>'product_id')::uuid;
  return v_id;
end $$;

create function public.create_reservation(p_starts_at timestamptz, p_people integer, p_comment text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  s public.business_settings; v_end timestamptz; v_local timestamp;
  v_used integer; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para reservar'; end if;
  if public.current_app_role() not in ('cliente','administrador') then
    raise exception 'Solo clientes o administración pueden crear reservas';
  end if;
  -- Una fila común serializa las reservas concurrentes y sus cambios de aforo.
  select * into s from public.business_settings where id for update;
  v_local := p_starts_at at time zone 'America/Lima';
  v_end := p_starts_at + make_interval(mins => s.slot_minutes);
  if p_starts_at is null or p_starts_at <= now() or p_starts_at > now() + interval '90 days'
    or p_people is null or p_people not between 1 and least(s.capacity,40)
    or length(coalesce(p_comment,'')) > 1000
    or v_local::time < s.opens_at
    or (v_end at time zone 'America/Lima')::date <> v_local::date
    or (v_end at time zone 'America/Lima')::time > s.closes_at then
    raise exception 'Fecha, horario o número de personas inválido';
  end if;
  -- Revisar cada comienzo dentro del intervalo, además de su inicio.
  -- Así se calcula el pico real de ocupación, no la suma de turnos consecutivos.
  select coalesce(max(occupied),0) into v_used from (
    select (select coalesce(sum(r.people),0) from public.reservations r
      where r.status in ('pendiente','confirmada') and r.starts_at <= t.point and r.ends_at > t.point) occupied
    from (
      select p_starts_at point union
      select starts_at from public.reservations
      where starts_at >= p_starts_at and starts_at < v_end and status in ('pendiente','confirmada')
    ) t
  ) loads;
  if v_used + p_people > s.capacity then raise exception 'No hay aforo para ese horario'; end if;
  insert into public.reservations(customer_id, starts_at, ends_at, people, comment)
  values(auth.uid(), p_starts_at, v_end, p_people, coalesce(p_comment,'')) returning id into v_id;
  return v_id;
end $$;

create function public.set_reservation_status(p_id uuid, p_status public.reservation_status)
returns void language plpgsql security definer set search_path = ''
as $$
declare r public.reservations; v_role public.app_role := public.current_app_role();
begin
  perform id from public.business_settings where id for update;
  select * into r from public.reservations where id = p_id for update;
  if not found or auth.uid() is null then raise exception 'Reserva no accesible'; end if;
  if not (
    (v_role = 'administrador' and
      ((r.status = 'pendiente' and p_status in ('confirmada','cancelada')) or
       (r.status = 'confirmada' and p_status in ('atendida','cancelada'))))
    or (r.customer_id = auth.uid() and p_status = 'cancelada'
      and r.status in ('pendiente','confirmada') and r.starts_at > now())
  ) then raise exception 'Cambio de reserva no permitido'; end if;
  update public.reservations set status = p_status where id = p_id;
end $$;

create function public.manage_order(p_id uuid, p_status public.order_status,
  p_courier uuid default null, p_verify_payment boolean default false)
returns void language plpgsql security definer set search_path = ''
as $$
declare o public.orders; v_role public.app_role := public.current_app_role();
begin
  select * into o from public.orders where id = p_id for update;
  if not found or auth.uid() is null then raise exception 'Pedido no accesible'; end if;
  if v_role is distinct from 'administrador' then
    if p_courier is not null or p_verify_payment then raise exception 'Solo administración'; end if;
    if not (
      (v_role = 'cocina' and o.status = 'confirmado' and p_status = 'en preparación')
      or (v_role = 'repartidor' and o.courier_id = auth.uid() and
        ((o.status = 'en preparación' and p_status = 'en camino')
          or (o.status = 'en camino' and p_status = 'entregado')))
    ) then raise exception 'Cambio de pedido no permitido'; end if;
  end if;
  if p_status is null or not (p_status = o.status or
    (o.status = 'pendiente' and p_status in ('confirmado','cancelado')) or
    (o.status = 'confirmado' and p_status in ('en preparación','cancelado')) or
    (o.status = 'en preparación' and p_status in ('en camino','cancelado')) or
    (o.status = 'en camino' and p_status in ('entregado','cancelado')))
    then raise exception 'Transición de estado inválida'; end if;
  if p_courier is not null and not exists
    (select 1 from public.profiles where id = p_courier and role = 'repartidor')
    then raise exception 'Repartidor inválido'; end if;
  if p_verify_payment and o.payment_method <> 'contraentrega' and not exists
    (select 1 from public.payment_receipts where order_id = p_id)
    then raise exception 'Falta el comprobante'; end if;
  if p_status = 'confirmado' and o.payment_method <> 'contraentrega'
    and not (o.payment_verified or p_verify_payment)
    then raise exception 'Valida el pago antes de confirmar'; end if;
  if p_status in ('en camino','entregado') and coalesce(p_courier,o.courier_id) is null
    then raise exception 'Asigna un repartidor'; end if;
  update public.orders set status = p_status, courier_id = coalesce(p_courier,courier_id),
    payment_verified = payment_verified or p_verify_payment where id = p_id;
end $$;

-- Toda escritura sensible pasa por funciones; no hay UPDATE directo de roles.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.business_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reservations enable row level security;
alter table public.payment_receipts enable row level security;

revoke all on public.profiles, public.categories, public.products, public.delivery_zones,
  public.business_settings, public.orders, public.order_items, public.reservations,
  public.payment_receipts from anon, authenticated;
grant select on public.categories, public.products, public.delivery_zones, public.business_settings to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items, public.reservations, public.payment_receipts to authenticated;
grant insert, update, delete on public.categories, public.products, public.delivery_zones to authenticated;
grant update on public.business_settings to authenticated;
grant insert on public.payment_receipts to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.current_app_role() = 'administrador');
create policy categories_read on public.categories for select to anon, authenticated using (true);
create policy products_read on public.products for select to anon, authenticated using (true);
create policy zones_read on public.delivery_zones for select to anon, authenticated using (true);
create policy settings_read on public.business_settings for select to anon, authenticated using (true);
create policy categories_admin on public.categories for all to authenticated
  using (public.current_app_role() = 'administrador') with check (public.current_app_role() = 'administrador');
create policy products_admin on public.products for all to authenticated
  using (public.current_app_role() = 'administrador') with check (public.current_app_role() = 'administrador');
create policy zones_admin on public.delivery_zones for all to authenticated
  using (public.current_app_role() = 'administrador') with check (public.current_app_role() = 'administrador');
create policy settings_admin on public.business_settings for update to authenticated
  using (public.current_app_role() = 'administrador') with check (public.current_app_role() = 'administrador');
create policy orders_read on public.orders for select to authenticated using (
  (customer_id = auth.uid() and public.current_app_role() = 'cliente')
  or public.current_app_role() in ('administrador','cocina')
  or (public.current_app_role() = 'repartidor' and courier_id = auth.uid())
);
create policy items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders where id = order_id));
create policy reservations_read on public.reservations for select to authenticated
  using (customer_id = auth.uid() or public.current_app_role() = 'administrador');
create policy receipts_read on public.payment_receipts for select to authenticated
  using (public.current_app_role() = 'administrador' or exists (
    select 1 from public.orders where id = order_id and customer_id = auth.uid()));

-- Comprobantes privados: el cliente solo puede añadir archivos a un pedido propio pendiente.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts','payment-receipts',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy receipt_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'payment-receipts' and exists (
    select 1 from public.orders o where o.id::text = (storage.foldername(name))[2]
    and (storage.foldername(name))[1] = auth.uid()::text and o.customer_id = auth.uid()
    and o.status = 'pendiente' and not o.payment_verified and o.payment_method <> 'contraentrega'
  )
);
create policy receipt_download on storage.objects for select to authenticated using (
  bucket_id = 'payment-receipts' and (
    public.current_app_role() = 'administrador' or
    ((storage.foldername(name))[1] = auth.uid()::text and exists (
      select 1 from public.orders where id::text = (storage.foldername(name))[2] and customer_id = auth.uid()
    ))
  )
);
create policy receipts_insert on public.payment_receipts for insert to authenticated with check (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()
    and o.status = 'pendiente' and not o.payment_verified and o.payment_method <> 'contraentrega')
  and exists (select 1 from storage.objects s where s.bucket_id = 'payment-receipts'
    and s.name = object_path and (storage.foldername(s.name))[1] = auth.uid()::text
    and (storage.foldername(s.name))[2] = order_id::text)
);

revoke execute on function public.current_app_role() from public, anon;
grant execute on function public.current_app_role() to authenticated;
revoke execute on function public.create_customer_profile() from public, anon, authenticated;
revoke execute on function public.create_order(text,text,text,text,uuid,public.payment_method,jsonb) from public, anon;
revoke execute on function public.create_reservation(timestamptz,integer,text) from public, anon;
revoke execute on function public.set_reservation_status(uuid,public.reservation_status) from public, anon;
revoke execute on function public.manage_order(uuid,public.order_status,uuid,boolean) from public, anon;
grant execute on function public.create_order(text,text,text,text,uuid,public.payment_method,jsonb) to authenticated;
grant execute on function public.create_reservation(timestamptz,integer,text) to authenticated;
grant execute on function public.set_reservation_status(uuid,public.reservation_status) to authenticated;
grant execute on function public.manage_order(uuid,public.order_status,uuid,boolean) to authenticated;

insert into public.categories(name,position) values
  ('Pollos',1),('Combos',2),('Parrillas',3),('Guarniciones',4),('Bebidas',5),('Postres',6);
insert into public.products(category_id,name,description,price)
select c.id,v.name,v.description,v.price from (values
  ('Pollos','1/4 de pollo a la brasa','Con papas fritas, ensalada fresca y cremas de la casa.',23.90),
  ('Pollos','Pollo entero a la brasa','Nuestro clásico para compartir. Con papas, ensalada y cremas.',79.90),
  ('Combos','Combo familiar','Pollo entero, papas familiares, ensalada y gaseosa de 1.5 L.',94.90),
  ('Parrillas','Anticuchos de corazón','Dos palitos con papa dorada, choclo y ají de la casa.',28.90),
  ('Guarniciones','Papas fritas familiares','Papas doradas y crocantes para compartir.',15.00),
  ('Bebidas','Chicha morada 1 L','Preparada en casa con maíz morado, piña y canela.',14.00),
  ('Postres','Suspiro a la limeña','Manjar suave coronado con merengue.',12.00)
) v(category,name,description,price) join public.categories c on c.name = v.category;
insert into public.delivery_zones(name,fee) values ('Zona cercana',5),('Zona intermedia',8),('Zona extendida',12);

-- Realtime respeta las políticas SELECT; no publicar comprobantes ni perfiles.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reservations') then
    alter publication supabase_realtime add table public.reservations;
  end if;
end $$;
commit;

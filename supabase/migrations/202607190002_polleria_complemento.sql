-- Complemento del SQL de la fase 1. Ejecutar UNA vez, DESPUÉS de 202607190001_polleria.sql.
-- No modifica ni borra datos de la migración inicial: solo agrega piezas que faltaban.
begin;
set local timezone = 'America/Lima';

-- 1. Bucket público de fotos de productos. Solo administración sube, cambia o borra.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists fotos_admin_insert on storage.objects;
drop policy if exists fotos_admin_update on storage.objects;
drop policy if exists fotos_admin_delete on storage.objects;
create policy fotos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.current_app_role() = 'administrador');
create policy fotos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.current_app_role() = 'administrador')
  with check (bucket_id = 'fotos' and public.current_app_role() = 'administrador');
create policy fotos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.current_app_role() = 'administrador');

create index if not exists products_category_idx on public.products(category_id);

-- 2. Freno al abuso: máximo 5 pedidos pendientes y 3 reservas vigentes por persona.
create or replace function public.limit_pending_orders() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.orders
      where customer_id = new.customer_id and status = 'pendiente') >= 5 then
    raise exception 'Tienes demasiados pedidos pendientes. Espera a que se confirmen o cancela alguno';
  end if;
  return new;
end $$;
drop trigger if exists orders_limit_pending on public.orders;
create trigger orders_limit_pending before insert on public.orders
for each row execute function public.limit_pending_orders();

create or replace function public.limit_active_reservations() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.reservations
      where customer_id = new.customer_id and status in ('pendiente','confirmada')
        and ends_at > now()) >= 3 then
    raise exception 'Ya tienes 3 reservas vigentes. Cancela una para crear otra';
  end if;
  return new;
end $$;
drop trigger if exists reservations_limit_active on public.reservations;
create trigger reservations_limit_active before insert on public.reservations
for each row execute function public.limit_active_reservations();

-- 3. El cliente puede cancelar su pedido mientras siga pendiente y sin pago validado.
create or replace function public.cancel_my_order(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_id for update;
  if not found or o.customer_id is distinct from auth.uid() then
    raise exception 'Pedido no accesible';
  end if;
  if o.status <> 'pendiente' or o.payment_verified then
    raise exception 'Este pedido ya no se puede cancelar desde aquí';
  end if;
  update public.orders set status = 'cancelado' where id = p_id;
end $$;

-- 4. Cada persona puede cambiar su nombre; el rol sigue protegido.
create or replace function public.update_my_profile(p_name text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 120 then
    raise exception 'Nombre inválido';
  end if;
  update public.profiles set display_name = trim(p_name) where id = auth.uid();
end $$;

-- 5. Administración: ver usuarios con su correo y asignar roles sin usar el SQL Editor.
create or replace function public.admin_list_users()
returns table(id uuid, email text, display_name text, role public.app_role, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.current_app_role() is distinct from 'administrador' then
    raise exception 'Solo administración';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.role, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;

create or replace function public.set_user_role(p_user uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.current_app_role() is distinct from 'administrador' then
    raise exception 'Solo administración';
  end if;
  if p_user = auth.uid() then
    raise exception 'No puedes cambiar tu propio rol';
  end if;
  if p_role is null then raise exception 'Rol inválido'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'Usuario no encontrado'; end if;
end $$;

-- 6. Resumen del panel: ventas del día (hora de Lima), pedidos activos, reservas de hoy y top 5.
create or replace function public.admin_summary() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Lima')::date;
  v_start timestamptz := (v_day::timestamp) at time zone 'America/Lima';
  v_end timestamptz := ((v_day + 1)::timestamp) at time zone 'America/Lima';
  v_result jsonb;
begin
  if public.current_app_role() is distinct from 'administrador' then
    raise exception 'Solo administración';
  end if;
  select jsonb_build_object(
    'sales_today', coalesce((select sum(total) from public.orders
      where created_at >= v_start and created_at < v_end and status <> 'cancelado'), 0),
    'orders_today', (select count(*) from public.orders
      where created_at >= v_start and created_at < v_end and status <> 'cancelado'),
    'active_orders', (select count(*) from public.orders
      where status in ('pendiente','confirmado','en preparación','en camino')),
    'reservations_today', (select count(*) from public.reservations
      where starts_at >= v_start and starts_at < v_end and status in ('pendiente','confirmada')),
    'top_products', coalesce((select jsonb_agg(t order by t.units desc) from (
      select i.product_name as name, sum(i.quantity)::int as units
      from public.order_items i join public.orders o on o.id = i.order_id
      where o.status <> 'cancelado' and o.created_at >= now() - interval '30 days'
      group by i.product_name order by sum(i.quantity) desc, i.product_name limit 5) t), '[]'::jsonb)
  ) into v_result;
  return v_result;
end $$;

-- 7. Disponibilidad para la pantalla de reservas: cupos libres por horario (sin datos personales).
--    Usa el mismo cálculo de pico de ocupación que create_reservation.
create or replace function public.reservation_availability(p_day date)
returns table(slot_start timestamptz, free integer)
language plpgsql stable security definer set search_path = ''
as $$
declare
  s public.business_settings; t timestamptz; v_end timestamptz;
  v_close timestamptz; v_used integer; v_today date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  if p_day is null or p_day < v_today or p_day > v_today + 90 then
    raise exception 'Fecha fuera de rango';
  end if;
  select * into s from public.business_settings where id;
  t := (p_day + s.opens_at) at time zone 'America/Lima';
  v_close := (p_day + s.closes_at) at time zone 'America/Lima';
  while t + make_interval(mins => s.slot_minutes) <= v_close loop
    v_end := t + make_interval(mins => s.slot_minutes);
    if t > now() then
      select coalesce(max(occupied), 0) into v_used from (
        select (select coalesce(sum(r.people), 0) from public.reservations r
          where r.status in ('pendiente','confirmada')
            and r.starts_at <= x.point and r.ends_at > x.point) occupied
        from (
          select t as point
          union
          select r2.starts_at from public.reservations r2
          where r2.starts_at >= t and r2.starts_at < v_end and r2.status in ('pendiente','confirmada')
        ) x
      ) loads;
      slot_start := t;
      free := greatest(s.capacity - v_used, 0);
      return next;
    end if;
    t := t + interval '30 minutes';
  end loop;
end $$;

-- 8. Permisos de ejecución: solo personas con sesión.
revoke execute on function public.limit_pending_orders() from public, anon, authenticated;
revoke execute on function public.limit_active_reservations() from public, anon, authenticated;
revoke execute on function public.cancel_my_order(uuid) from public, anon;
revoke execute on function public.update_my_profile(text) from public, anon;
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.set_user_role(uuid, public.app_role) from public, anon;
revoke execute on function public.admin_summary() from public, anon;
revoke execute on function public.reservation_availability(date) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;
grant execute on function public.update_my_profile(text) to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_summary() to authenticated;
grant execute on function public.reservation_availability(date) to authenticated;

commit;

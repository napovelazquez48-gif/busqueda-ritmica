-- =====================================================================
--  Búsqueda del tesoro · Supabase
--  Pegar TODO esto en Supabase → SQL Editor → New query → Run.
--  El email de las profes ya está cargado (línea marcada con  ◄◄◄).
--  (es el usuario de las profes que creaste en Authentication → Users).
-- =====================================================================

-- ---------- Tablas ----------
create table if not exists public.partidas (
  id           uuid primary key,
  color        text not null,
  nombre       text not null,
  etapa        int  not null default 0,      -- etapa en la que va (N = terminó)
  puntos       int  not null default 0,      -- puntos de consignas (sin fotos)
  bonus        int  not null default 0,      -- bonus por tiempo (al terminar)
  puntos_foto  int  not null default 10,     -- lo que vale cada foto aprobada
  inicio       timestamptz not null default now(),
  fin          timestamptz,
  actualizado  timestamptz not null default now()
);

create table if not exists public.fotos (
  id          uuid primary key default gen_random_uuid(),
  partida_id  uuid not null references public.partidas(id) on delete cascade,
  etapa       int  not null,
  path        text not null,
  estado      text not null default 'pendiente' check (estado in ('pendiente','aprobada','rechazada')),
  creada      timestamptz not null default now(),
  revisada    timestamptz,
  mult        int  not null default 1 check (mult between 1 and 3),   -- 1 = normal, 2 = doble, 3 = triple
  unique (partida_id, etapa)
);
alter table public.fotos add column if not exists mult int not null default 1 check (mult between 1 and 3);

-- Quiénes son "profes" (pueden ver y aprobar fotos)
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.partidas enable row level security;
alter table public.fotos    enable row level security;
alter table public.staff    enable row level security;

create or replace function public.es_staff()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- ---------- Permisos: las chicas (anon) NO leen ni escriben tablas directamente ----------
-- Solo las profes (staff) acceden a las tablas; las chicas usan las funciones de abajo.
drop policy if exists staff_partidas_select on public.partidas;
drop policy if exists staff_partidas_delete on public.partidas;
drop policy if exists staff_fotos_select    on public.fotos;
drop policy if exists staff_fotos_update    on public.fotos;
drop policy if exists staff_fotos_delete    on public.fotos;
create policy staff_partidas_select on public.partidas for select to authenticated using (public.es_staff());
create policy staff_partidas_delete on public.partidas for delete to authenticated using (public.es_staff());
create policy staff_fotos_select    on public.fotos    for select to authenticated using (public.es_staff());
create policy staff_fotos_update    on public.fotos    for update to authenticated using (public.es_staff()) with check (public.es_staff());
create policy staff_fotos_delete    on public.fotos    for delete to authenticated using (public.es_staff());

-- ---------- Funciones que usa la app de los equipos ----------
create or replace function public.guardar_partida(
  p_id uuid, p_color text, p_nombre text, p_etapa int, p_puntos int,
  p_bonus int, p_puntos_foto int, p_inicio timestamptz, p_fin timestamptz
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_id is null or p_color is null or char_length(p_color) not between 1 and 20 then
    raise exception 'datos invalidos';
  end if;
  insert into public.partidas as p (id, color, nombre, etapa, puntos, bonus, puntos_foto, inicio, fin, actualizado)
  values (
    p_id, p_color, left(coalesce(nullif(trim(p_nombre), ''), 'Equipo'), 40),
    least(greatest(coalesce(p_etapa, 0), 0), 100),
    least(greatest(coalesce(p_puntos, 0), 0), 1000),
    least(greatest(coalesce(p_bonus, 0), 0), 1000),
    least(greatest(coalesce(p_puntos_foto, 0), 0), 100),
    coalesce(p_inicio, now()), p_fin, now()
  )
  on conflict (id) do update set
    nombre = excluded.nombre, etapa = excluded.etapa, puntos = excluded.puntos,
    bonus = excluded.bonus, puntos_foto = excluded.puntos_foto, fin = excluded.fin, actualizado = now();
end $$;

create or replace function public.registrar_foto(p_partida uuid, p_etapa int, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.partidas where id = p_partida) then
    raise exception 'partida inexistente';
  end if;
  if p_path is null or left(p_path, 37) <> (p_partida::text || '/') then
    raise exception 'ruta invalida';
  end if;
  insert into public.fotos (partida_id, etapa, path) values (p_partida, p_etapa, p_path)
  on conflict (partida_id, etapa) do update
    set path = excluded.path, estado = 'pendiente', revisada = null, mult = 1
    where public.fotos.estado <> 'aprobada';
end $$;

drop function if exists public.estado_fotos(uuid);
create function public.estado_fotos(p_partida uuid)
returns table (etapa int, estado text, mult int) language sql security definer stable set search_path = public as $$
  select f.etapa, f.estado, f.mult from public.fotos f where f.partida_id = p_partida;
$$;

revoke all on function public.guardar_partida(uuid,text,text,int,int,int,int,timestamptz,timestamptz) from public;
revoke all on function public.registrar_foto(uuid,int,text) from public;
revoke all on function public.estado_fotos(uuid) from public;
grant execute on function public.guardar_partida(uuid,text,text,int,int,int,int,timestamptz,timestamptz) to anon, authenticated;
grant execute on function public.registrar_foto(uuid,int,text) to anon, authenticated;
grant execute on function public.estado_fotos(uuid) to anon, authenticated;

-- ---------- Ranking público (solo nombre del equipo, color y puntos) ----------
create or replace view public.ranking as
select
  p.id, p.color, p.nombre, p.etapa, p.inicio, p.fin, p.puntos, p.bonus,
  (count(f.id) filter (where f.estado = 'aprobada'))::int as fotos_ok,
  (count(f.id) filter (where f.estado = 'pendiente'))::int as fotos_pend,
  (p.puntos + p.bonus + p.puntos_foto * coalesce(sum(f.mult) filter (where f.estado = 'aprobada'), 0))::int as total
from public.partidas p
left join public.fotos f on f.partida_id = p.id
group by p.id;

grant select on public.ranking to anon, authenticated;

-- ---------- Fotos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists fotos_subir  on storage.objects;
drop policy if exists fotos_ver    on storage.objects;
drop policy if exists fotos_borrar on storage.objects;
create policy fotos_subir  on storage.objects for insert to anon, authenticated with check (bucket_id = 'fotos');
create policy fotos_ver    on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.es_staff());
create policy fotos_borrar on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.es_staff());

-- ---------- Dar permiso de profe al usuario ----------
insert into public.staff (user_id)
select id from auth.users where email = 'ciudadritmica@gmail.com'     -- ◄◄◄ poné acá el email del usuario de las profes
on conflict do nothing;

-- Plata que entra y sale del emprendimiento.
create table public.movimientos (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
	tipo text not null,
	-- Siempre positivo: el signo lo pone el tipo.
	monto numeric(14, 2) not null,
	detalle text not null,
	fecha date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
	creado_en timestamptz not null default now(),
	constraint movimientos_tipo_valido check (tipo in ('ingreso', 'egreso')),
	constraint movimientos_monto_positivo check (monto > 0),
	constraint movimientos_detalle_largo check (char_length(btrim(detalle)) between 1 and 120)
);

-- La lista se pide siempre por usuario y de lo más nuevo a lo más viejo.
create index movimientos_user_fecha_idx on public.movimientos (user_id, fecha desc, creado_en desc);

-- Costos fijos del cotizador: una sola fila por usuario.
-- Los que arrancan en null son datos que solo sabe Tonchi: la app los pide en vez de inventarlos.
create table public.costos (
	user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
	precio_kilo numeric(12, 2),
	precio_kwh numeric(12, 2),
	valor_hora numeric(12, 2),
	precio_maquina numeric(14, 2) not null default 851900,
	vida_util_horas integer not null default 4000,
	consumo_watts integer not null default 100,
	fallas_pct numeric(5, 2) not null default 10,
	comision_pct numeric(5, 2) not null default 0,
	ganancia_pct numeric(6, 2) not null default 100,
	actualizado_en timestamptz not null default now(),
	constraint costos_precio_kilo_valido check (precio_kilo >= 0),
	constraint costos_precio_kwh_valido check (precio_kwh >= 0),
	constraint costos_valor_hora_valido check (valor_hora >= 0),
	constraint costos_precio_maquina_valido check (precio_maquina >= 0),
	constraint costos_vida_util_valida check (vida_util_horas > 0),
	constraint costos_consumo_valido check (consumo_watts >= 0),
	constraint costos_fallas_validas check (fallas_pct between 0 and 100),
	-- Con 100% de comisión no hay precio que alcance.
	constraint costos_comision_valida check (comision_pct >= 0 and comision_pct < 100),
	constraint costos_ganancia_valida check (ganancia_pct between 0 and 1000)
);

-- Cada uno ve y toca solo lo suyo.
alter table public.movimientos enable row level security;
alter table public.costos enable row level security;

create policy "ver mis movimientos" on public.movimientos
	for select to authenticated
	using ((select auth.uid()) = user_id);

create policy "anotar mis movimientos" on public.movimientos
	for insert to authenticated
	with check ((select auth.uid()) = user_id);

create policy "corregir mis movimientos" on public.movimientos
	for update to authenticated
	using ((select auth.uid()) = user_id)
	with check ((select auth.uid()) = user_id);

create policy "borrar mis movimientos" on public.movimientos
	for delete to authenticated
	using ((select auth.uid()) = user_id);

create policy "ver mis costos" on public.costos
	for select to authenticated
	using ((select auth.uid()) = user_id);

create policy "crear mis costos" on public.costos
	for insert to authenticated
	with check ((select auth.uid()) = user_id);

create policy "corregir mis costos" on public.costos
	for update to authenticated
	using ((select auth.uid()) = user_id)
	with check ((select auth.uid()) = user_id);

-- La suma la hace Postgres: la API corta en 1000 filas y el saldo daría mal.
-- security_invoker hace que la vista respete el RLS de movimientos.
create view public.balance with (security_invoker = true) as
	select
		user_id,
		coalesce(sum(monto) filter (where tipo = 'ingreso'), 0) as ingresos,
		coalesce(sum(monto) filter (where tipo = 'egreso'), 0) as egresos
	from public.movimientos
	group by user_id;

-- Permisos explícitos: Supabase ya no expone las tablas nuevas por defecto.
revoke all on public.movimientos, public.costos, public.balance from anon, authenticated;
grant select, insert, update, delete on public.movimientos to authenticated;
grant select, insert, update on public.costos to authenticated;
grant select on public.balance to authenticated;

-- Al crear la cuenta queda cargada la compra de la impresora y los costos de arranque.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.arrancar_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	insert into public.movimientos (user_id, tipo, monto, detalle, fecha)
	values (new.id, 'egreso', 851900, 'Impresora Bambu Lab A1', date '2026-12-14');

	insert into public.costos (user_id) values (new.id);

	return new;
end;
$$;

revoke execute on function private.arrancar_cuenta() from public, anon, authenticated;

create trigger arrancar_cuenta
	after insert on auth.users
	for each row execute function private.arrancar_cuenta();

-- Por si la cuenta se creó antes de correr esta migración: el trigger no la agarró.
insert into public.movimientos (user_id, tipo, monto, detalle, fecha)
select id, 'egreso', 851900, 'Impresora Bambu Lab A1', date '2026-12-14' from auth.users;

insert into public.costos (user_id) select id from auth.users;

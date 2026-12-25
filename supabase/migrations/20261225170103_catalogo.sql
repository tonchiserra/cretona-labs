-- El catálogo público. Balance y costos no se tocan.

-- Quién puede editarlo. El rol va en app_metadata, que cada uno puede ver pero no cambiarse.
create function private.es_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
	select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'rol' = 'admin', false)
$$;

revoke execute on function private.es_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.es_admin() to authenticated;

create table public.productos (
	id uuid primary key default gen_random_uuid(),
	slug text not null unique,
	nombre text not null,
	frase text not null default '',
	-- Null es "Consultanos el precio".
	precio numeric(12, 2),
	-- Un texto por escena. Vacío usa el que trae el código.
	texto_impresion text not null default '',
	texto_cerca text not null default '',
	texto_partes text not null default '',
	texto_medidas text not null default '',
	texto_colores text not null default '',
	-- De la pieza armada. Las calcula el panel a partir del STL.
	ancho_mm numeric(6, 1),
	alto_mm numeric(6, 1),
	profundo_mm numeric(6, 1),
	orden integer not null default 0,
	publicado boolean not null default false,
	-- La primera vez que se publicó. Desde ahí el slug no cambia más, para no romper links compartidos.
	publicado_en timestamptz,
	creado_en timestamptz not null default now(),
	actualizado_en timestamptz not null default now(),
	constraint productos_slug_valido check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
	constraint productos_nombre_largo check (char_length(btrim(nombre)) between 1 and 60),
	constraint productos_frase_larga check (char_length(frase) <= 120),
	constraint productos_textos_largos check (
		greatest(
			char_length(texto_impresion), char_length(texto_cerca), char_length(texto_partes),
			char_length(texto_medidas), char_length(texto_colores)
		) <= 280
	),
	constraint productos_precio_positivo check (precio > 0),
	constraint productos_medidas_positivas check (ancho_mm > 0 and alto_mm > 0 and profundo_mm > 0),
	constraint productos_publicado_completo check (
		not publicado
		or (publicado_en is not null and ancho_mm is not null and alto_mm is not null and profundo_mm is not null)
	)
);

-- Cada parte es un STL simplificado, de un solo color. De abajo para arriba.
create table public.partes (
	id uuid primary key default gen_random_uuid(),
	producto_id uuid not null references public.productos (id) on delete cascade,
	orden smallint not null,
	nombre text not null,
	modelo text not null,
	-- Cuartos de vuelta.
	giro_x smallint not null default 0,
	giro_y smallint not null default 0,
	giro_z smallint not null default 0,
	altura_mm numeric(6, 1) not null default 0,
	superficie_mm2 numeric(12, 1) not null,
	constraint partes_orden_unico unique (producto_id, orden),
	constraint partes_nombre_largo check (char_length(btrim(nombre)) between 1 and 40),
	constraint partes_modelo_valido check (modelo ~ '^productos/[0-9a-f-]{36}/[0-9a-f-]{36}\.glb$'),
	constraint partes_giros_validos check (giro_x between 0 and 3 and giro_y between 0 and 3 and giro_z between 0 and 3),
	constraint partes_superficie_positiva check (superficie_mm2 > 0)
);

-- Los colores van en el mismo orden que las partes.
create table public.combinaciones (
	id uuid primary key default gen_random_uuid(),
	producto_id uuid not null references public.productos (id) on delete cascade,
	orden smallint not null,
	nombre text not null,
	colores text[] not null,
	foto text not null,
	constraint combinaciones_orden_unico unique (producto_id, orden),
	constraint combinaciones_nombre_largo check (char_length(btrim(nombre)) between 1 and 60),
	constraint combinaciones_foto_valida check (foto ~ '^productos/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
	constraint combinaciones_colores_de_marca check (
		cardinality(colores) > 0 and colores <@ array['hueso', 'berenjena', 'petroleo', 'coral']
	),
	-- Regla del manual: petróleo y berenjena nunca van uno sobre el otro.
	constraint combinaciones_colores_compatibles check (not colores @> array['petroleo', 'berenjena'])
);

create table public.banners (
	lugar text primary key,
	titulo text not null,
	-- El segundo renglón, en DM Serif.
	acento text not null default '',
	texto text not null default '',
	boton text not null default '',
	enlace text not null default '',
	-- Vacía muestra un placeholder de la marca.
	imagen text not null default '',
	imagen_alt text not null default '',
	constraint banners_lugar_valido check (lugar in ('principal', 'secundario')),
	constraint banners_titulo_largo check (char_length(btrim(titulo)) between 1 and 60),
	constraint banners_acento_largo check (char_length(acento) <= 60),
	constraint banners_texto_largo check (char_length(texto) <= 280),
	constraint banners_boton_largo check (char_length(boton) <= 30),
	-- Una dirección de esta web o https. Nunca "//otro-sitio" ni "javascript:".
	constraint banners_enlace_valido check (enlace = '' or enlace ~ '^(/([^/\\\s]\S*)?|https://\S+)$'),
	constraint banners_boton_con_enlace check ((boton = '') = (enlace = '')),
	constraint banners_imagen_valida check (imagen = '' or imagen ~ '^banners/[0-9a-f-]{36}\.webp$'),
	constraint banners_imagen_alt_larga check (char_length(imagen_alt) <= 160)
);

-- Una sola fila.
create table public.ajustes (
	id boolean primary key default true,
	-- Con código de país y sin signos, como lo pide wa.me.
	whatsapp text not null default '',
	instagram text not null default '',
	demora text not null default '',
	constraint ajustes_fila_unica check (id),
	constraint ajustes_whatsapp_valido check (whatsapp ~ '^([0-9]{10,15})?$'),
	constraint ajustes_instagram_valido check (instagram ~ '^([A-Za-z0-9._]{1,30})?$'),
	constraint ajustes_demora_larga check (char_length(demora) <= 80)
);

alter table public.productos enable row level security;
alter table public.partes enable row level security;
alter table public.combinaciones enable row level security;
alter table public.banners enable row level security;
alter table public.ajustes enable row level security;

-- Público: solo lo publicado.
create policy "el público ve lo publicado" on public.productos
	for select to anon
	using (publicado);

create policy "el público ve las partes de lo publicado" on public.partes
	for select to anon
	using (exists (select 1 from public.productos p where p.id = producto_id and p.publicado));

create policy "el público ve las combinaciones de lo publicado" on public.combinaciones
	for select to anon
	using (exists (select 1 from public.productos p where p.id = producto_id and p.publicado));

create policy "todos ven los banners" on public.banners
	for select to anon, authenticated
	using (true);

create policy "todos ven los ajustes" on public.ajustes
	for select to anon, authenticated
	using (true);

-- Con sesión: lo mismo que el público, salvo que seas admin.
create policy "con sesión se ve lo publicado y el admin ve todo" on public.productos
	for select to authenticated
	using (publicado or (select private.es_admin()));

create policy "con sesión se ven las partes de lo visible" on public.partes
	for select to authenticated
	using (
		(select private.es_admin())
		or exists (select 1 from public.productos p where p.id = producto_id and p.publicado)
	);

create policy "con sesión se ven las combinaciones de lo visible" on public.combinaciones
	for select to authenticated
	using (
		(select private.es_admin())
		or exists (select 1 from public.productos p where p.id = producto_id and p.publicado)
	);

create policy "el admin crea productos" on public.productos
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin corrige productos" on public.productos
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

create policy "el admin borra productos" on public.productos
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin crea partes" on public.partes
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin borra partes" on public.partes
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin crea combinaciones" on public.combinaciones
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin borra combinaciones" on public.combinaciones
	for delete to authenticated
	using ((select private.es_admin()));

create policy "el admin corrige los banners" on public.banners
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

create policy "el admin corrige los ajustes" on public.ajustes
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

-- Permisos explícitos, como en la migración anterior.
revoke all on public.productos, public.partes, public.combinaciones, public.banners, public.ajustes from anon, authenticated;
grant select on public.productos, public.partes, public.combinaciones, public.banners, public.ajustes to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;
grant insert, delete on public.partes, public.combinaciones to authenticated;
grant update on public.banners, public.ajustes to authenticated;

-- Guarda un producto con sus partes y combinaciones: todo o nada. Devuelve el slug que quedó.
-- Corre con los permisos de quien la llama, así que las políticas de arriba siguen mandando.
create function public.guardar_producto(datos jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
	el_id uuid := (datos ->> 'id')::uuid;
	las_partes jsonb := coalesce(datos -> 'partes', '[]');
	las_combinaciones jsonb := coalesce(datos -> 'combinaciones', '[]');
	a_publicar boolean := coalesce((datos ->> 'publicado')::boolean, false);
	anterior public.productos;
	el_slug text := datos ->> 'slug';
	intento integer := 1;
begin
	if el_id is null then
		raise exception 'falta_id';
	end if;

	select * into anterior from public.productos p where p.id = el_id for update;

	if anterior.publicado_en is not null then
		el_slug := anterior.slug;
	else
		while exists (select 1 from public.productos p where p.slug = el_slug and p.id <> el_id) loop
			intento := intento + 1;
			el_slug := (datos ->> 'slug') || '-' || intento;
		end loop;
	end if;

	if exists (
		select 1 from jsonb_array_elements(las_combinaciones) c
		where jsonb_array_length(c -> 'colores') is distinct from jsonb_array_length(las_partes)
	) then
		raise exception 'un_color_por_parte';
	end if;

	if a_publicar then
		if jsonb_array_length(las_partes) = 0 then
			raise exception 'faltan_partes';
		end if;
		if jsonb_array_length(las_combinaciones) = 0 then
			raise exception 'faltan_combinaciones';
		end if;
		if not exists (select 1 from public.ajustes a where a.whatsapp <> '') then
			raise exception 'falta_whatsapp';
		end if;
	end if;

	insert into public.productos as p (
		id, slug, nombre, frase, precio,
		texto_impresion, texto_cerca, texto_partes, texto_medidas, texto_colores,
		ancho_mm, alto_mm, profundo_mm, orden, publicado, publicado_en
	)
	values (
		el_id, el_slug, datos ->> 'nombre', coalesce(datos ->> 'frase', ''), (datos ->> 'precio')::numeric,
		coalesce(datos ->> 'texto_impresion', ''), coalesce(datos ->> 'texto_cerca', ''),
		coalesce(datos ->> 'texto_partes', ''), coalesce(datos ->> 'texto_medidas', ''),
		coalesce(datos ->> 'texto_colores', ''),
		(datos ->> 'ancho_mm')::numeric, (datos ->> 'alto_mm')::numeric, (datos ->> 'profundo_mm')::numeric,
		-- Los nuevos van al final.
		(select coalesce(max(o.orden) + 1, 0) from public.productos o),
		a_publicar,
		case when a_publicar then coalesce(anterior.publicado_en, now()) else anterior.publicado_en end
	)
	on conflict (id) do update set
		slug = excluded.slug,
		nombre = excluded.nombre,
		frase = excluded.frase,
		precio = excluded.precio,
		texto_impresion = excluded.texto_impresion,
		texto_cerca = excluded.texto_cerca,
		texto_partes = excluded.texto_partes,
		texto_medidas = excluded.texto_medidas,
		texto_colores = excluded.texto_colores,
		ancho_mm = excluded.ancho_mm,
		alto_mm = excluded.alto_mm,
		profundo_mm = excluded.profundo_mm,
		publicado = excluded.publicado,
		publicado_en = excluded.publicado_en,
		actualizado_en = now();

	delete from public.partes where producto_id = el_id;
	insert into public.partes (producto_id, orden, nombre, modelo, giro_x, giro_y, giro_z, altura_mm, superficie_mm2)
	select
		el_id, f.lugar - 1, f.parte ->> 'nombre', f.parte ->> 'modelo',
		coalesce((f.parte ->> 'giro_x')::smallint, 0), coalesce((f.parte ->> 'giro_y')::smallint, 0),
		coalesce((f.parte ->> 'giro_z')::smallint, 0), coalesce((f.parte ->> 'altura_mm')::numeric, 0),
		(f.parte ->> 'superficie_mm2')::numeric
	from jsonb_array_elements(las_partes) with ordinality as f (parte, lugar);

	delete from public.combinaciones where producto_id = el_id;
	insert into public.combinaciones (producto_id, orden, nombre, colores, foto)
	select
		el_id, f.lugar - 1, f.combinacion ->> 'nombre',
		array(select jsonb_array_elements_text(f.combinacion -> 'colores')), f.combinacion ->> 'foto'
	from jsonb_array_elements(las_combinaciones) with ordinality as f (combinacion, lugar);

	return el_slug;
end;
$$;

revoke execute on function public.guardar_producto(jsonb) from public, anon;
grant execute on function public.guardar_producto(jsonb) to authenticated;

-- Modelos y fotos. Es público: lo que se ve en la web se puede bajar. Los nombres no se reutilizan,
-- por eso no hay permiso para pisar un archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 5242880, array['model/gltf-binary', 'image/webp']);

create policy "el admin ve los archivos del catálogo" on storage.objects
	for select to authenticated
	using (bucket_id = 'catalogo' and (select private.es_admin()));

create policy "el admin sube archivos del catálogo" on storage.objects
	for insert to authenticated
	with check (bucket_id = 'catalogo' and (select private.es_admin()));

create policy "el admin borra archivos del catálogo" on storage.objects
	for delete to authenticated
	using (bucket_id = 'catalogo' and (select private.es_admin()));

insert into public.ajustes default values;

insert into public.banners (lugar, titulo, acento, texto, boton, enlace) values
	('principal', 'Decoración con', 'dopamina', 'Cosas lindas para la casa, impresas en 3D, con curvas y mucho color.', 'Ver las piezas', '/#piezas'),
	('secundario', 'Todo sale de', 'una planta', 'La cretona es una planta de hojas con el centro oscuro y el borde dentado de otro color. De ahí salen el nombre y el símbolo.', '', '');

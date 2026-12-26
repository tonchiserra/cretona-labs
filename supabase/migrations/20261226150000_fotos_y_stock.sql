-- Las fotos de verdad de cada producto: las que saca Tonchi, no las que dibuja el panel.
create table public.fotos (
	id uuid primary key default gen_random_uuid(),
	producto_id uuid not null references public.productos (id) on delete cascade,
	orden smallint not null,
	archivo text not null,
	-- En píxeles, para reservarle el lugar antes de que cargue.
	ancho integer not null,
	alto integer not null,
	constraint fotos_orden_unico unique (producto_id, orden),
	constraint fotos_archivo_valido check (archivo ~ '^productos/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
	constraint fotos_tamanio_valido check (ancho between 1 and 10000 and alto between 1 and 10000)
);

alter table public.fotos enable row level security;

create policy "el público ve las fotos de lo publicado" on public.fotos
	for select to anon
	using (exists (select 1 from public.productos p where p.id = producto_id and p.publicado));

create policy "con sesión se ven las fotos de lo visible" on public.fotos
	for select to authenticated
	using (
		(select private.es_admin())
		or exists (select 1 from public.productos p where p.id = producto_id and p.publicado)
	);

create policy "el admin crea fotos" on public.fotos
	for insert to authenticated
	with check ((select private.es_admin()));

create policy "el admin borra fotos" on public.fotos
	for delete to authenticated
	using ((select private.es_admin()));

revoke all on public.fotos from anon, authenticated;
grant select on public.fotos to anon, authenticated;
grant insert, delete on public.fotos to authenticated;

-- Los filamentos que hay. Los demás de la lista (lib/catalogo/colores.ts) salen como agotados.
-- Arranca con blanco y azul cobalto.
alter table public.ajustes
	add column colores text[] not null default array['#ffffff', '#0056b8'],
	add constraint ajustes_colores_validos check (
		cardinality(colores) <= 100
		and array_to_string(colores, ',', '?') ~ '^(#[0-9a-f]{6}(,#[0-9a-f]{6})*)?$'
	);

-- Es la misma de antes, con las fotos. Al reemplazarla conserva sus permisos.
create or replace function public.guardar_producto(datos jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
	el_id uuid := (datos ->> 'id')::uuid;
	las_partes jsonb := coalesce(datos -> 'partes', '[]');
	las_combinaciones jsonb := coalesce(datos -> 'combinaciones', '[]');
	las_fotos jsonb := coalesce(datos -> 'fotos', '[]');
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
		id, slug, nombre, frase, precio, precio_anterior,
		texto_impresion, texto_cerca, texto_partes, texto_medidas, texto_colores,
		ancho_mm, alto_mm, profundo_mm, orden, publicado, publicado_en
	)
	values (
		el_id, el_slug, datos ->> 'nombre', coalesce(datos ->> 'frase', ''), (datos ->> 'precio')::numeric,
		(datos ->> 'precio_anterior')::numeric,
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
		precio_anterior = excluded.precio_anterior,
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

	delete from public.fotos where producto_id = el_id;
	insert into public.fotos (producto_id, orden, archivo, ancho, alto)
	select el_id, f.lugar - 1, f.foto ->> 'archivo', (f.foto ->> 'ancho')::integer, (f.foto ->> 'alto')::integer
	from jsonb_array_elements(las_fotos) with ordinality as f (foto, lugar);

	return el_slug;
end;
$$;

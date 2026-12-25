-- El precio de antes, que sale tachado al lado del actual. Null es que no hay oferta.
alter table public.productos
	add column precio_anterior numeric(12, 2),
	add constraint productos_precio_anterior_mayor check (
		precio_anterior is null or (precio is not null and precio_anterior > precio)
	);

-- Es la misma de antes, con precio_anterior. Al reemplazarla conserva sus permisos.
create or replace function public.guardar_producto(datos jsonb)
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

	return el_slug;
end;
$$;

-- Los productos dejan de estar limitados a los cuatro colores de la marca: cada parte guarda el color de su
-- filamento, como "#e8622c".
alter table public.combinaciones
	drop constraint combinaciones_colores_de_marca,
	drop constraint combinaciones_colores_compatibles;

update public.combinaciones c
set colores = (
	select array_agg(
		case u.color
			when 'hueso' then '#f3ecdd'
			when 'berenjena' then '#2a1640'
			when 'petroleo' then '#1f5f63'
			when 'coral' then '#f2735e'
			else u.color
		end
		order by u.lugar
	)
	from unnest(c.colores) with ordinality as u (color, lugar)
);

-- Un nulo se escribe "?" y no pasa.
alter table public.combinaciones
	add constraint combinaciones_colores_validos check (
		cardinality(colores) > 0
		and array_to_string(colores, ',', '?') ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6})*$'
	);

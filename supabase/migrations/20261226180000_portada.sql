-- La escena de la portada. La arma el panel con los primeros productos publicados de la lista, y la rehace cada vez
-- que cambian. Una sola fila.
create table public.portada (
	id boolean primary key default true,
	-- La carpeta del bucket con las fotos. Null es que todavía no se sacaron.
	carpeta uuid,
	-- De qué productos, modelos y colores salieron. Si no coincide con la lista de ahora, hay que rehacerlas.
	firma text not null default '',
	-- Qué producto es cada pieza y su silueta en la foto, para poder tocarla. En el orden de la lista.
	piezas jsonb not null default '[]',
	constraint portada_fila_unica check (id),
	constraint portada_firma_valida check (firma ~ '^([0-9a-f]{64})?$'),
	constraint portada_piezas_validas check (
		case when jsonb_typeof(piezas) = 'array' then jsonb_array_length(piezas) <= 6 else false end
	),
	constraint portada_piezas_livianas check (octet_length(piezas::text) <= 200000)
);

alter table public.portada enable row level security;

create policy "todos ven la portada" on public.portada
	for select to anon, authenticated
	using (true);

create policy "el admin rehace la portada" on public.portada
	for update to authenticated
	using ((select private.es_admin()))
	with check ((select private.es_admin()));

revoke all on public.portada from anon, authenticated;
grant select on public.portada to anon, authenticated;
grant update on public.portada to authenticated;

insert into public.portada default values;

-- El rol se mira en la cuenta y no en el token de la sesión: el token sigue diciendo "admin" hasta que vence,
-- más o menos una hora, aunque a esa cuenta ya le hayan sacado el rol, la hayan suspendido o ya no exista.
-- Corre con permisos de su dueño porque nadie más puede leer auth.users, y solo contesta por quien pregunta.
create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from auth.users u
		where u.id = (select auth.uid())
			and u.raw_app_meta_data ->> 'rol' = 'admin'
			and u.deleted_at is null
			and (u.banned_until is null or u.banned_until <= now())
	)
$$;

-- Ya estaban así. Se repiten porque ahora la función puede leer más que quien la llama.
revoke execute on function private.es_admin() from public, anon;
grant execute on function private.es_admin() to authenticated;

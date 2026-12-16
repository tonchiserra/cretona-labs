// Cómo se guarda la sesión. Supabase deja la cookie legible desde JavaScript para poder usarla en el
// navegador; acá todo pasa por el servidor, así que se cierra: un script colado no la puede robar.
export const OPCIONES_DE_GALLETA = {
	httpOnly: true,
	sameSite: "lax",
	path: "/",
	// En Vercel viaja solo por HTTPS. En tu máquina no hay HTTPS y Safari la descartaría.
	secure: Boolean(process.env.VERCEL)
} as const

import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { OPCIONES_DE_GALLETA } from "./galletas"

const LOGIN = "/login"
const HEADERS_DE_CACHE = ["cache-control", "expires", "pragma"]

// Renueva la sesión en cada pedido y manda al login a quien no entró.
export const renovarSesion = async (request: NextRequest) => {
	let respuesta = NextResponse.next({ request })

	let supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
		{
			cookieOptions: OPCIONES_DE_GALLETA,
			cookies: {
				getAll: () => request.cookies.getAll(),
				setAll: (nuevas, headers) => {
					nuevas.forEach(({ name, value }) => request.cookies.set(name, value))
					respuesta = NextResponse.next({ request })
					nuevas.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options))
					Object.entries(headers).forEach(([clave, valor]) => respuesta.headers.set(clave, valor))
				}
			}
		}
	)

	// Ojo: no metas código entre createServerClient y getClaims, o la sesión se puede cortar sola.
	// getClaims verifica la firma del token; getSession no, así que acá no sirve.
	let { data } = await supabase.auth.getClaims()
	let enLogin = request.nextUrl.pathname === LOGIN

	if (Boolean(data?.claims) !== enLogin) return respuesta

	// Sin sesión va al login; con sesión, el login no tiene sentido.
	let destino = NextResponse.redirect(new URL(enLogin ? "/" : LOGIN, request.url))
	respuesta.cookies.getAll().forEach(galleta => destino.cookies.set(galleta))
	HEADERS_DE_CACHE.forEach(clave => {
		let valor = respuesta.headers.get(clave)
		if (valor) destino.headers.set(clave, valor)
	})
	return destino
}

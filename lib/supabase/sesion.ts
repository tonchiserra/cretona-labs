import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { OPCIONES_DE_GALLETA } from "./galletas"
import { esAdmin } from "./rol"

const LOGIN = "/login"
const PANEL = "/admin"
const SOLO_ADMIN = ["/admin/catalogo", "/admin/vista"]
// Ninguna página vive acá: Next contesta con su 404.
const NO_EXISTE = "/no-existe"
const HEADERS_DE_CACHE = ["cache-control", "expires", "pragma"]

// Si la sesión se renovó en este pedido, las cookies nuevas tienen que viajar igual.
const conLaSesion = (destino: NextResponse, respuesta: NextResponse) => {
	respuesta.cookies.getAll().forEach(galleta => destino.cookies.set(galleta))
	HEADERS_DE_CACHE.forEach(clave => {
		let valor = respuesta.headers.get(clave)
		if (valor) destino.headers.set(clave, valor)
	})
	return destino
}

// Renueva la sesión en cada pedido y manda al login a quien no entró.
export const renovarSesion = async (request: NextRequest) => {
	let respuesta = NextResponse.next({ request })
	let saturado = false

	let supabase = createServerClient(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
		{
			cookieOptions: OPCIONES_DE_GALLETA,
			global: {
				fetch: async (...pedido: Parameters<typeof fetch>) => {
					let contesto = await fetch(...pedido)
					saturado ||= contesto.status === 429
					return contesto
				}
			},
			cookies: {
				getAll: () => request.cookies.getAll(),
				setAll: (nuevas, headers) => {
					// Con "demasiados pedidos" Supabase borraría la sesión, que está sana: se la deja para el próximo intento.
					if (saturado && nuevas.every(({ value }) => !value)) return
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
	let ruta = request.nextUrl.pathname
	let enLogin = ruta === LOGIN
	let ir = (a: string) => new URL(a, request.url)

	if (data?.claims && !esAdmin(data.claims) && SOLO_ADMIN.some(base => ruta === base || ruta.startsWith(`${base}/`))) {
		return conLaSesion(NextResponse.rewrite(ir(NO_EXISTE)), respuesta)
	}

	if (Boolean(data?.claims) !== enLogin) return respuesta

	// Sin sesión va al login; con sesión, el login no tiene sentido.
	return conLaSesion(NextResponse.redirect(ir(enLogin ? PANEL : LOGIN)), respuesta)
}

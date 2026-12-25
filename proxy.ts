import type { NextRequest } from "next/server"
import { renovarSesion } from "@/lib/supabase/sesion"

export const proxy = (request: NextRequest) => renovarSesion(request)

// Solo donde hace falta sesión: las páginas públicas no leen cookies y se sirven ya armadas.
export const config = {
	matcher: ["/admin/:path*", "/login"]
}

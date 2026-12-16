import type { NextRequest } from "next/server"
import { renovarSesion } from "@/lib/supabase/sesion"

export const proxy = (request: NextRequest) => renovarSesion(request)

export const config = {
	matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|ico|webp|woff2)$).*)"]
}

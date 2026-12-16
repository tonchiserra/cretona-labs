import "server-only"
import { createServerClient } from "@supabase/ssr"
import { io } from "next/cache"
import { cookies } from "next/headers"
import { OPCIONES_DE_GALLETA } from "./galletas"
import type { Database } from "./tipos"

// Un cliente nuevo por pedido: nunca lo guardes en una variable global.
export const crearCliente = async () => {
	// Supabase compara la hora con el vencimiento del token: esto le dice a Next que no lo prerenderice.
	await io()
	let galletas = await cookies()

	return createServerClient<Database>(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
		{
			cookieOptions: OPCIONES_DE_GALLETA,
			cookies: {
				getAll: () => galletas.getAll(),
				setAll: nuevas => {
					try {
						nuevas.forEach(({ name, value, options }) => galletas.set(name, value, options))
					} catch {
						// Un Server Component no puede escribir cookies. No pasa nada: la sesión la renueva proxy.ts.
					}
				}
			}
		}
	)
}

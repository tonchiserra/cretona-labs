"use server"

import { redirect } from "next/navigation"
import { crearCliente } from "@/lib/supabase/servidor"

// Devuelve el problema para mostrar. Si entra, redirige y no devuelve nada.
export const entrar = async (_previo: string, datos: FormData): Promise<string> => {
	let supabase = await crearCliente()
	let { error } = await supabase.auth.signInWithPassword({
		email: String(datos.get("email") ?? "").trim(),
		password: String(datos.get("password") ?? "")
	})

	if (!error) redirect("/admin")
	if (error.code === "invalid_credentials") return "El mail o la contraseña no coinciden."
	if (error.status === 429) return "Demasiados intentos. Esperá un ratito y probá de nuevo."
	return "No pude conectarme. Fijate la conexión y probá de nuevo."
}

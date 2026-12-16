// Crea el usuario de prueba en el Supabase local. Correlo después de cada `pnpm db:reset`.
// Se niega a tocar cualquier proyecto que no esté en esta máquina.
import { execFileSync } from "node:child_process"

const EMAIL = "tonchi@cretona.test"
const PASSWORD = "cretona-local"

let estado = JSON.parse(execFileSync("pnpm", ["exec", "supabase", "status", "--output", "json"], { encoding: "utf8" }))
let url = new URL(estado.API_URL)

if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
	throw new Error(`Esto es solo para el Supabase local, y ${url.hostname} no lo es.`)
}

let respuesta = await fetch(`${url.origin}/auth/v1/admin/users`, {
	method: "POST",
	headers: { apikey: estado.SECRET_KEY, "Content-Type": "application/json" },
	body: JSON.stringify({ email: EMAIL, password: PASSWORD, email_confirm: true })
})

if (!respuesta.ok) {
	let { error_code: codigo, msg: mensaje } = await respuesta.json()
	if (codigo !== "email_exists") throw new Error(mensaje)
}

console.log(`Listo. Entrá con ${EMAIL} y la contraseña ${PASSWORD}`)

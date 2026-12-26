// Acceso al Supabase del proyecto para los scripts y las pruebas. Las claves se piden a la CLI, que ya está
// conectada en esta compu, y quedan solo en memoria.
import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"

const correr = argumentos => JSON.parse(execFileSync("pnpm", ["exec", "supabase", ...argumentos, "--output", "json"], {
	encoding: "utf8",
	stdio: ["ignore", "pipe", "ignore"]
}))

let { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publica } = process.env
if (!url) {
	process.loadEnvFile(".env.local")
	;({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publica } = process.env)
}

if (!url || !publica) throw new Error("Faltan los datos de Supabase en .env.local.")

export const API = url
export const CLAVE_PUBLICA = publica

let secreta = ""
export const claveSecreta = () => {
	if (secreta) return secreta
	let claves = correr(["projects", "api-keys", `--remote=${new URL(API).hostname.split(".")[0]}`, "--reveal"])
	let lista = Array.isArray(claves) ? claves : claves.keys ?? claves.api_keys
	secreta = lista.find(({ type, api_key: clave }) => type === "secret" || clave?.startsWith("sb_secret_")).api_key
	return secreta
}

export const pedir = async (ruta, { token, metodo = "GET", cuerpo, tipo = "application/json", headers = {} } = {}) => {
	let respuesta = await fetch(`${API}${ruta}`, {
		method: metodo,
		headers: {
			apikey: CLAVE_PUBLICA,
			"Content-Type": tipo,
			Prefer: "return=representation",
			...(token && { Authorization: `Bearer ${token}` }),
			...headers
		},
		body: cuerpo === undefined || tipo !== "application/json" ? cuerpo : JSON.stringify(cuerpo)
	})
	let texto = await respuesta.text()
	let datos = null
	try { datos = texto ? JSON.parse(texto) : null } catch { datos = texto }
	return { status: respuesta.status, datos }
}

const admin = (ruta, metodo, cuerpo) => pedir(`/auth/v1/admin${ruta}`, { metodo, cuerpo, headers: { apikey: claveSecreta() } })

// Cuentas descartables: nacen y mueren con lo que las usa. Nunca se toca la de Tonchi.
export const crearCuenta = async ({ rol } = {}) => {
	let email = `prueba-${randomUUID()}@cretona.test`
	let password = randomUUID()
	let { datos: usuario } = await admin("/users", "POST", { email, password, email_confirm: true, app_metadata: rol ? { rol } : {} })
	if (!usuario?.id) throw new Error(`No pude crear la cuenta de prueba: ${JSON.stringify(usuario)}`)
	let { datos: sesion } = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email, password } })
	return { id: usuario.id, email, password, token: sesion.access_token, refresh: sesion.refresh_token }
}

const soloDePrueba = email => { if (!email.endsWith("@cretona.test")) throw new Error("Esa cuenta no es de prueba.") }

// La sesión que ya tenía abierta sigue con el token de antes, que todavía dice "admin".
export const sacarRol = ({ id, email }) => {
	soloDePrueba(email)
	return admin(`/users/${id}`, "PUT", { app_metadata: { rol: null } })
}

export const borrarCuenta = ({ id, email }) => {
	soloDePrueba(email)
	return admin(`/users/${id}`, "DELETE")
}

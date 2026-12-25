import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { test as base, expect, type Page } from "@playwright/test"

type Estado = { API_URL: string, PUBLISHABLE_KEY: string, SECRET_KEY: string }

const estado: Estado = JSON.parse(
	execFileSync("pnpm", ["exec", "supabase", "status", "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
)

export const API = estado.API_URL
export const CLAVE_PUBLICA = estado.PUBLISHABLE_KEY

if (!["127.0.0.1", "localhost"].includes(new URL(API).hostname)) {
	throw new Error("Las pruebas borran datos: solo corren contra el Supabase local.")
}

const IMPRESORA = { tipo: "egreso", monto: 851900, detalle: "Impresora Bambu Lab A1", fecha: "2026-12-14" }
const COSTOS_DE_ARRANQUE = {
	precio_kilo: null,
	precio_kwh: null,
	valor_hora: null,
	precio_maquina: 851900,
	vida_util_horas: 4000,
	consumo_watts: 100,
	fallas_pct: 10,
	comision_pct: 0,
	ganancia_pct: 100
}

// Pide a la API de datos como lo haría cualquiera con la clave pública, con o sin sesión.
export const pedir = async (ruta: string, { token, metodo = "GET", cuerpo, headers = {} }: {
	token?: string
	metodo?: string
	cuerpo?: unknown
	headers?: Record<string, string>
} = {}) => {
	let respuesta = await fetch(`${API}${ruta}`, {
		method: metodo,
		headers: {
			apikey: CLAVE_PUBLICA,
			"Content-Type": "application/json",
			Prefer: "return=representation",
			...(token && { Authorization: `Bearer ${token}` }),
			...headers
		},
		body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
	})
	let texto = await respuesta.text()
	return { status: respuesta.status, datos: texto ? JSON.parse(texto) : null }
}

const admin = (ruta: string, metodo: string, cuerpo?: unknown) => pedir(`/auth/v1/admin${ruta}`, {
	metodo,
	cuerpo,
	headers: { apikey: estado.SECRET_KEY }
})

export type Cuenta = { id: string, email: string, password: string, token: string, refresh: string }

export const crearCuenta = async (): Promise<Cuenta> => {
	let email = `prueba-${randomUUID()}@cretona.test`
	let password = randomUUID()
	let { datos: usuario } = await admin("/users", "POST", { email, password, email_confirm: true })
	let { datos: sesion } = await pedir("/auth/v1/token?grant_type=password", { metodo: "POST", cuerpo: { email, password } })
	return { id: usuario.id, email, password, token: sesion.access_token, refresh: sesion.refresh_token }
}

export const borrarCuenta = ({ id }: Cuenta) => admin(`/users/${id}`, "DELETE")

// Deja la cuenta como recién creada.
export const limpiar = async ({ id, token }: Cuenta) => {
	await pedir(`/rest/v1/movimientos?user_id=eq.${id}`, { token, metodo: "DELETE" })
	await pedir("/rest/v1/movimientos", { token, metodo: "POST", cuerpo: IMPRESORA })
	await pedir(`/rest/v1/costos?user_id=eq.${id}`, { token, metodo: "PATCH", cuerpo: COSTOS_DE_ARRANQUE })
}

export const entrar = async (page: Page, { email, password }: Pick<Cuenta, "email" | "password">) => {
	await page.goto("/login")
	await page.getByLabel("Mail").fill(email)
	await page.getByRole("textbox", { name: "Contraseña" }).fill(password)
	await page.getByRole("button", { name: "Entrar" }).click()
}

// Una cuenta por proceso y la sesión reutilizada: Supabase limita la cantidad de logins.
export const test = base.extend<{ limpia: void }, { cuenta: Cuenta, sesion: Awaited<ReturnType<Page["context"]>>["storageState"] extends (...a: never[]) => Promise<infer S> ? S : never }>({
	cuenta: [async ({}, usar) => {
		let cuenta = await crearCuenta()
		await usar(cuenta)
		await borrarCuenta(cuenta)
	}, { scope: "worker" }],

	sesion: [async ({ browser, cuenta }, usar, info) => {
		let page = await browser.newPage({ baseURL: info.project.use.baseURL })
		await entrar(page, cuenta)
		await page.waitForURL("/admin")
		let sesion = await page.context().storageState()
		await page.close()
		await usar(sesion)
	}, { scope: "worker" }],

	storageState: async ({ sesion }, usar) => usar(sesion),

	limpia: [async ({ cuenta }, usar) => {
		await limpiar(cuenta)
		await usar()
	}, { auto: true }]
})

export { expect }

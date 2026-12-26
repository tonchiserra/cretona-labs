import { test as base, expect, type Page } from "@playwright/test"
import { borrarCuenta, crearCuenta as crear, pedir as pedirALaNube } from "../scripts/nube.mjs"

// Las pruebas corren contra la base de verdad. Por eso cada una trabaja solo con cuentas descartables y con lo
// que ella misma creó: ningún filtro puede alcanzar los datos de Tonchi, ni siquiera si fallara un permiso.
export { API, CLAVE_PUBLICA, borrarCuenta, sacarRol } from "../scripts/nube.mjs"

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
export const pedir = (ruta: string, opciones: {
	token?: string
	metodo?: string
	cuerpo?: unknown
	headers?: Record<string, string>
} = {}): ReturnType<typeof pedirALaNube> => pedirALaNube(ruta, opciones as Parameters<typeof pedirALaNube>[1])

export type Cuenta = { id: string, email: string, password: string, token: string, refresh: string }

export const crearCuenta = (opciones: { rol?: string } = {}): Promise<Cuenta> => crear(opciones as Parameters<typeof crear>[0])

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

// La página entera, con sus datos (llegan en el mismo HTML) y sus letras. No sirve esperar "networkidle": Next
// deja precargas de links abiertas y a veces no llega nunca.
export const asentar = async (page: Page) => {
	await page.waitForLoadState("load")
	await page.evaluate(() => document.fonts.ready.then(() => null))
	await page.waitForTimeout(300)
}

// Una cuenta por proceso y la sesión reutilizada: Supabase limita la cantidad de logins.
export const test = base.extend<{ limpia: void }, { rol: string | undefined, cuenta: Cuenta, sesion: Awaited<ReturnType<Page["context"]>>["storageState"] extends (...a: never[]) => Promise<infer S> ? S : never }>({
	// Con test.use({ rol: "admin" }) la cuenta de esa prueba puede editar el catálogo.
	rol: [undefined, { scope: "worker", option: true }],

	cuenta: [async ({ rol }, usar) => {
		let cuenta = await crearCuenta({ rol })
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

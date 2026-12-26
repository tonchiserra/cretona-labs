import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Page, Request } from "@playwright/test"
import { claveSecreta } from "../scripts/nube.mjs"
import { borrarCuenta, crearCuenta, entrar, expect, pedir, test, type Cuenta } from "./base"

const VISITA = { storageState: { cookies: [], origins: [] } }

let victima: Cuenta
let ajeno: string

const fila = async () => (await pedir(`/rest/v1/movimientos?id=eq.${ajeno}`, { token: victima.token })).datos[0]
const intacta = async () => expect(await fila()).toMatchObject({ user_id: victima.id, monto: 851900, detalle: "Impresora Bambu Lab A1" })

// En cada prueba, "cuenta" es quien ataca y "victima" es la dueña de los datos.
test.beforeAll(async () => {
	victima = await crearCuenta()
	let { datos } = await pedir("/rest/v1/movimientos?select=id", { token: victima.token })
	ajeno = datos[0].id
})

test.afterEach(intacta)
test.afterAll(() => borrarCuenta(victima))

test.describe("base de datos", () => {
	test("sin sesión no se lee ni se escribe nada", async () => {
		for (let tabla of ["movimientos", "costos", "balance"]) {
			for (let metodo of ["GET", "POST", "PATCH", "DELETE"]) {
				// Solo apunta a la víctima: si un permiso fallara, no se lleva puesto nada real.
				let { status } = await pedir(`/rest/v1/${tabla}?user_id=eq.${victima.id}`, {
					metodo,
					cuerpo: metodo === "GET" ? undefined : {}
				})
				expect(status, `${metodo} ${tabla}`).toBeGreaterThanOrEqual(400)
			}
		}
	})

	test("nadie se puede registrar solo, ni entrar como anónimo", async () => {
		let registro = await pedir("/auth/v1/signup", { metodo: "POST", cuerpo: { email: "colado@cretona.test", password: "colado-12345" } })
		expect(registro.datos.error_code).toBe("signup_disabled")
		let anonimo = await pedir("/auth/v1/signup", { metodo: "POST", cuerpo: {} })
		expect(anonimo.status).toBeGreaterThanOrEqual(400)
	})

	test("otra cuenta no ve, no edita y no borra lo ajeno", async ({ cuenta }) => {
		let { token } = cuenta
		expect((await pedir(`/rest/v1/movimientos?id=eq.${ajeno}`, { token })).datos).toEqual([])
		expect((await pedir(`/rest/v1/balance?user_id=eq.${victima.id}`, { token })).datos).toEqual([])
		expect((await pedir(`/rest/v1/costos?user_id=eq.${victima.id}`, { token })).datos).toEqual([])
		expect((await pedir(`/rest/v1/movimientos?id=eq.${ajeno}`, { token, metodo: "PATCH", cuerpo: { monto: 1 } })).datos).toEqual([])
		expect((await pedir(`/rest/v1/movimientos?id=eq.${ajeno}`, { token, metodo: "DELETE" })).datos).toEqual([])
	})

	test("no se puede escribir a nombre de otro ni pisar su fila", async ({ cuenta }) => {
		let { token } = cuenta
		let nuevo = { tipo: "ingreso", monto: 1, detalle: "x" }
		expect((await pedir("/rest/v1/movimientos", { token, metodo: "POST", cuerpo: { ...nuevo, user_id: victima.id } })).status).toBe(403)
		expect((await pedir("/rest/v1/movimientos?on_conflict=id", {
			token,
			metodo: "POST",
			cuerpo: { ...nuevo, id: ajeno },
			headers: { Prefer: "resolution=merge-duplicates" }
		})).status).toBeGreaterThanOrEqual(400)
		expect((await pedir(`/rest/v1/movimientos?user_id=eq.${cuenta.id}`, { token, metodo: "PATCH", cuerpo: { user_id: victima.id } })).status).toBe(403)
		expect((await pedir("/rest/v1/costos?on_conflict=user_id", {
			token,
			metodo: "POST",
			cuerpo: { user_id: victima.id, precio_kilo: 1 },
			headers: { Prefer: "resolution=merge-duplicates" }
		})).status).toBeGreaterThanOrEqual(400)
	})

	test("las funciones internas no se pueden llamar desde afuera", async ({ cuenta }) => {
		expect((await pedir("/rest/v1/rpc/arrancar_cuenta", { token: cuenta.token, metodo: "POST", cuerpo: {} })).status).toBe(404)
		let privado = await pedir("/rest/v1/rpc/arrancar_cuenta", { token: cuenta.token, metodo: "POST", cuerpo: {}, headers: { "Content-Profile": "private" } })
		expect(privado.status).toBeGreaterThanOrEqual(400)
	})
})

// Captura el pedido que manda la app al guardar, para repetirlo en condiciones hostiles.
const capturarGuardado = async (page: Page): Promise<Request> => {
	await page.goto("/admin")
	await page.getByRole("button", { name: "Anotar movimiento" }).click()
	await page.getByLabel("Monto").fill("777")
	await page.getByLabel("¿En qué o de qué?").fill("Capturado")
	let pedido = page.waitForRequest(posible => posible.method() === "POST" && Boolean(posible.headers()["next-action"]))
	await page.getByRole("button", { name: "Anotar", exact: true }).click()
	await expect(page.getByRole("status")).toHaveText("Anotado.")
	return pedido
}

const capturados = async ({ token }: Cuenta) => (await pedir("/rest/v1/movimientos?detalle=eq.Capturado", { token })).datos.length

const repetir = async (pedido: Request, cambios: Record<string, string>) => {
	let headers = await pedido.allHeaders()
	let limpios = Object.fromEntries(Object.entries({ ...headers, ...cambios }).filter(([clave, valor]) => !clave.startsWith(":") && !["host", "content-length"].includes(clave) && valor !== ""))
	return fetch(pedido.url(), { method: "POST", headers: limpios, body: new Uint8Array(pedido.postDataBuffer()!), redirect: "manual" })
}

test.describe("acciones del servidor", () => {
	test("sin sesión no guardan nada", async ({ page, cuenta }) => {
		let pedido = await capturarGuardado(page)
		await repetir(pedido, { cookie: "" })
		expect(await capturados(cuenta)).toBe(1)
	})

	test("rechazan pedidos de otro sitio (CSRF)", async ({ page, cuenta }) => {
		let pedido = await capturarGuardado(page)
		let respuesta = await repetir(pedido, { origin: "https://malo.example" })
		expect(respuesta.status).toBeGreaterThanOrEqual(400)
		expect(await capturados(cuenta)).toBe(1)
	})

	test("el mismo pedido sin tocar sí funciona", async ({ page, cuenta }) => {
		// Control: si esto fallara, las dos pruebas de arriba pasarían por la razón equivocada.
		let pedido = await capturarGuardado(page)
		await repetir(pedido, {})
		expect(await capturados(cuenta)).toBe(2)
	})

	test("no editan un movimiento ajeno aunque cambies el id", async ({ page }) => {
		await page.goto("/admin")
		await page.getByRole("button", { name: /Corregir: / }).click()
		for (let id of [ajeno, "x,user_id.neq.0", "' or 1=1 --"]) {
			await page.locator("input[name=id]").evaluate((campo: HTMLInputElement, valor) => { campo.value = valor }, id)
			await page.getByLabel("Monto").fill("1")
			await page.getByRole("button", { name: "Guardar cambios" }).click()
			await expect(page.locator("form [role=alert]")).toContainText("No se pudo guardar")
		}
	})

	test("no borran un movimiento ajeno aunque cambies el id", async ({ page, cuenta }) => {
		await page.goto("/admin")
		let { datos: [propio] } = await pedir("/rest/v1/movimientos?select=id", { token: cuenta.token })
		let cambiado = false
		await page.route("/admin", async (ruta, pedido) => {
			let cuerpo = pedido.postData()
			if (!pedido.headers()["next-action"] || !cuerpo?.includes(propio.id)) return ruta.continue()
			cambiado = true
			return ruta.continue({ postData: cuerpo.replaceAll(propio.id, ajeno) })
		})
		await page.getByRole("button", { name: /Corregir: / }).click()
		await page.getByRole("button", { name: "Borrar" }).click()
		await page.getByRole("button", { name: "Sí, borralo" }).click()
		await page.waitForTimeout(1000)
		expect(cambiado).toBe(true)
	})
})

test.describe("sesión", () => {
	test.use(VISITA)

	test("las páginas privadas mandan al login, también a la navegación interna", async ({ request, baseURL }) => {
		for (let ruta of ["/admin", "/admin/cotizador", "/admin/cotizador?x=1", "//admin/cotizador", "/%61dmin/cotizador"]) {
			let variantes: Record<string, string>[] = [{}, { RSC: "1" }, { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy" }]
			for (let headers of variantes) {
				let respuesta = await request.get(`${baseURL}${ruta}`, { headers, maxRedirects: 0 })
				let cuerpo = await respuesta.text()
				expect(cuerpo, ruta).not.toContain("851.900")
				expect([307, 308, 404], `${ruta} ${JSON.stringify(headers)}`).toContain(respuesta.status())
			}
		}
	})

	test("una cookie falsificada no entra", async ({ page, context, cuenta, baseURL }) => {
		await entrar(page, cuenta)
		await page.waitForURL("/admin")
		let [galleta] = (await context.cookies()).filter(({ name }) => name.includes("auth-token"))
		let sesion = JSON.parse(Buffer.from(decodeURIComponent(galleta.value).replace(/^base64-/, ""), "base64url").toString())
		let [cabecera, carga, firma] = sesion.access_token.split(".")
		let codificar = (dato: object) => Buffer.from(JSON.stringify(dato)).toString("base64url")
		let robada = codificar({ ...JSON.parse(Buffer.from(carga, "base64url").toString()), sub: victima.id })

		let falsos = {
			"otro usuario, misma firma": `${cabecera}.${robada}.${firma}`,
			"sin firma (alg none)": `${codificar({ alg: "none", typ: "JWT" })}.${robada}.`
		}
		for (let [nombre, token] of Object.entries(falsos)) {
			let valor = `base64-${codificar({ ...sesion, access_token: token, refresh_token: "falso" })}`
			let respuesta = await fetch(`${baseURL}/admin`, { headers: { cookie: `${galleta.name}=${valor}` }, redirect: "manual" })
			expect(respuesta.status, nombre).toBe(307)
			expect(respuesta.headers.get("location"), nombre).toContain("/login")
		}
	})

	test("JavaScript no puede leer la cookie de sesión", async ({ page, context, cuenta }) => {
		await entrar(page, cuenta)
		await page.waitForURL("/admin")
		let galletas = (await context.cookies()).filter(({ name }) => name.includes("auth-token"))
		expect(galletas.length).toBeGreaterThan(0)
		for (let { httpOnly, sameSite } of galletas) {
			expect(httpOnly).toBe(true)
			expect(sameSite).toBe("Lax")
		}
		expect(await page.evaluate(() => document.cookie)).not.toContain("auth-token")
	})

	test("al salir, la sesión queda anulada en el servidor", async ({ page, context, cuenta }) => {
		await entrar(page, cuenta)
		await page.waitForURL("/admin")
		let [galleta] = (await context.cookies()).filter(({ name }) => name.includes("auth-token"))
		let { refresh_token: refresh } = JSON.parse(Buffer.from(decodeURIComponent(galleta.value).replace(/^base64-/, ""), "base64url").toString())
		await page.getByRole("button", { name: "Salir" }).click()
		await page.waitForURL("/login")
		let { status } = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: refresh } })
		expect(status).toBe(400)
	})

	test("el error de login no revela si el mail existe", async ({ page, cuenta }) => {
		for (let email of [cuenta.email, "nadie@cretona.test"]) {
			await entrar(page, { email, password: "no-es-esta" })
			await expect(page.locator("form [role=alert]")).toHaveText("El mail o la contraseña no coinciden.")
		}
	})
})

test.describe("navegador", () => {
	test("el texto malicioso se muestra, no se ejecuta (XSS)", async ({ page, cuenta }) => {
		let ataques = ["<img src=x onerror=window.hackeado=1>", "<script>window.hackeado=1</script>", "\"><svg onload=window.hackeado=1>"]
		for (let detalle of ataques) {
			await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "egreso", monto: 1, detalle } })
		}
		await page.goto("/admin")
		for (let detalle of ataques) await expect(page.getByText(detalle)).toBeVisible()
		expect(await page.evaluate(() => "hackeado" in window)).toBe(false)
	})

	test("los encabezados protegen las páginas", async ({ page }) => {
		for (let ruta of ["/admin", "/admin/cotizador"]) {
			let headers = (await page.goto(ruta))!.headers()
			expect(headers["content-security-policy"], ruta).toContain("frame-ancestors 'none'")
			expect(headers["content-security-policy"], ruta).toMatch(/connect-src 'self' https:\/\/\S+\.supabase\.co;/)
			expect(headers["x-frame-options"], ruta).toBe("DENY")
			expect(headers["x-content-type-options"], ruta).toBe("nosniff")
			expect(headers["referrer-policy"], ruta).toBe("strict-origin-when-cross-origin")
			expect(headers["x-powered-by"], ruta).toBeUndefined()
			expect(headers["cache-control"], ruta).toMatch(/private|no-store/)
		}
	})

	test("no hay claves secretas en lo que se manda al navegador", () => {
		let carpeta = join(process.cwd(), ".next/static")
		let archivos = readdirSync(carpeta, { recursive: true, encoding: "utf8" }).filter(nombre => /\.(js|css|json|map)$/.test(nombre))
		expect(archivos.length).toBeGreaterThan(5)
		let secreta = claveSecreta()
		for (let archivo of archivos) {
			let contenido = readFileSync(join(carpeta, archivo), "utf8")
			expect(contenido.includes(secreta) || /sb_secret_|service_role/.test(contenido), archivo).toBe(false)
		}
	})
})

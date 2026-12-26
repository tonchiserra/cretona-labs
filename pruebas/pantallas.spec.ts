import AxeBuilder from "@axe-core/playwright"
import { asentar, borrarCuenta, crearCuenta, entrar, expect, pedir, test } from "./base"

const ANCHOS = [320, 390, 768, 1024, 1440]

for (let ruta of ["/admin", "/admin/cotizador"]) {
	test(`${ruta} no desborda en ningún ancho`, async ({ page, cuenta }) => {
		await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "ingreso", monto: 123456789, detalle: "Supercalifragilísticoespialidoso".repeat(3) } })
		for (let width of ANCHOS) {
			await page.setViewportSize({ width, height: 800 })
			await page.goto(ruta)
			await expect(page.getByRole("main")).toBeVisible()
			await asentar(page)
			let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
			expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
		}
	})

	test(`${ruta} es accesible`, async ({ page }) => {
		await page.goto(ruta)
		await asentar(page)
		if (ruta === "/admin") await page.getByRole("button", { name: "Anotar movimiento" }).click()
		// Espera a que termine la transición: a mitad de camino los colores están mezclados.
		await page.waitForTimeout(800)
		let { violations } = await new AxeBuilder({ page }).analyze()
		expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
	})
}

test.describe("sin sesión", () => {
	test.use({ storageState: { cookies: [], origins: [] } })

	test("el login es accesible y no desborda", async ({ page }) => {
		await page.goto("/login")
		let { violations } = await new AxeBuilder({ page }).analyze()
		expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
		for (let width of ANCHOS) {
			await page.setViewportSize({ width, height: 800 })
			let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
			expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
		}
	})

	test("con la contraseña mal avisa y conserva el mail", async ({ page, cuenta }) => {
		await entrar(page, { email: cuenta.email, password: "no-es-esta" })
		await expect(page.getByRole("form").or(page.locator("form")).first().getByRole("alert")).toHaveText("El mail o la contraseña no coinciden.")
		await expect(page.getByLabel("Mail")).toHaveValue(cuenta.email)
	})

	test("entra, y al salir no se puede volver con atrás", async ({ page, cuenta }) => {
		await entrar(page, cuenta)
		await expect(page.getByText("−$851.900").first()).toBeVisible()
		// Pasa por otra pantalla para que atrás lleve al balance, y no a lo que había antes de entrar.
		await page.getByRole("link", { name: "Cotizador" }).click()
		await page.waitForURL("/admin/cotizador")
		await page.getByRole("button", { name: "Salir" }).click()
		await page.waitForURL("/login")
		await page.evaluate(() => history.back())
		await page.waitForTimeout(1500)
		await expect(page).toHaveURL("/login")
		await expect(page.getByLabel("Mail")).toBeVisible()
		await expect(page.getByText("851.900")).toHaveCount(0)
	})

	test("los costos de una cuenta no le quedan a la que entra después", async ({ page, context, cuenta }) => {
		let otra = await crearCuenta()
		try {
			await entrar(page, cuenta)
			await page.waitForURL("/admin")
			await page.getByRole("link", { name: "Cotizador" }).click()
			let kilo = page.getByRole("form", { name: "Tus costos" }).getByLabel("Filamento")
			await kilo.fill("33.333")

			// Sale desde otra pestaña: esta no se entera hasta que toca algo.
			let pestania = await context.newPage()
			await pestania.goto("/admin")
			await pestania.getByRole("button", { name: "Salir" }).click()
			await pestania.waitForURL("/login")
			await page.getByRole("link", { name: "Balance" }).click()
			await page.waitForURL("/login")

			await page.getByLabel("Mail").fill(otra.email)
			await page.getByRole("textbox", { name: "Contraseña" }).fill(otra.password)
			await page.getByRole("button", { name: "Entrar" }).click()
			await page.waitForURL("/admin")
			await page.getByRole("link", { name: "Cotizador" }).click()
			await page.waitForURL("/admin/cotizador")
			await expect(kilo).toHaveValue("")
		} finally {
			await borrarCuenta(otra)
		}
	})

	test("la home es pública y no deja cookies", async ({ page, context }) => {
		let respuesta = await page.goto("/")
		expect(respuesta!.status()).toBe(200)
		expect(new URL(page.url()).pathname).toBe("/")
		await expect(page.getByRole("banner").getByRole("img", { name: "Cretona Labs" })).toBeVisible()
		expect(await context.cookies()).toEqual([])
	})

	test("la dirección vieja del cotizador sigue llevando ahí", async ({ request, baseURL }) => {
		let respuesta = await request.get(`${baseURL}/cotizador`, { maxRedirects: 0 })
		expect(respuesta.status()).toBe(307)
		expect(respuesta.headers().location).toContain("/admin/cotizador")
	})
})

test.describe("sin JavaScript", () => {
	test.use({ storageState: { cookies: [], origins: [] }, javaScriptEnabled: false })

	test("se puede entrar igual, y la contraseña mal también avisa", async ({ page, cuenta }) => {
		await entrar(page, { email: cuenta.email, password: "no-es-esta" })
		await expect(page.locator("form [role=alert]")).toHaveText("El mail o la contraseña no coinciden.")
		await entrar(page, cuenta)
		await page.waitForURL("/admin")
	})
})

test("la lámpara en 3D reemplaza a la plana y se prende al recuperar todo", async ({ page, cuenta }) => {
	await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "ingreso", monto: 900000, detalle: "Ventas" } })
	await page.goto("/admin")
	await expect(page.locator("[data-lista] canvas")).toBeVisible()
	await expect(page.getByRole("meter")).toContainText("100 % recuperado. Por eso está prendida.")
	await expect(page.locator("[data-prendida=true]")).toHaveCount(1)
})

test("sin WebGL queda la versión plana y todo sigue andando", async ({ page }) => {
	await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
	await page.goto("/admin/cotizador")
	await asentar(page)
	await page.getByRole("form", { name: "Tus costos" }).getByLabel("Filamento").fill("20.000")
	await page.getByLabel("Filamento").first().fill("100")
	await expect(page.getByText("y te quedan")).toBeVisible()
	await expect(page.locator("canvas")).toHaveCount(0)
	await expect(page.locator("[style*='--centro'] > svg")).toBeVisible()
})

test("no hay errores en la consola al recorrer la app", async ({ page }) => {
	let errores: string[] = []
	page.on("console", mensaje => mensaje.type() === "error" && errores.push(mensaje.text()))
	page.on("pageerror", error => errores.push(String(error)))
	await page.goto("/admin")
	await page.getByRole("link", { name: "Cotizador" }).click()
	await expect(page.getByRole("heading", { name: "La pieza" })).toBeVisible()
	await page.getByRole("link", { name: "Balance" }).click()
	await expect(page.getByRole("heading", { name: "Movimientos" })).toBeVisible()
	expect(errores).toEqual([])
})

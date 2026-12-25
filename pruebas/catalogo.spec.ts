import AxeBuilder from "@axe-core/playwright"
import { expect, pedir, test } from "./base"

// Comparan la web con lo que haya publicado en ese momento, así sirven con cualquier producto.
type Publicado = { slug: string, nombre: string, precio: number | null }

let publicados: Publicado[]
let whatsapp: string

test.use({ storageState: { cookies: [], origins: [] } })

test.beforeAll(async () => {
	publicados = (await pedir("/rest/v1/productos?select=slug,nombre,precio&order=orden")).datos
	whatsapp = (await pedir("/rest/v1/ajustes?select=whatsapp")).datos[0].whatsapp
})

test("la home muestra todo lo publicado, en orden y con su precio", async ({ page }) => {
	await page.goto("/")
	let tarjetas = page.locator("#piezas").getByRole("listitem")
	await expect(tarjetas).toHaveCount(publicados.length)
	for (let [i, { slug, nombre, precio }] of publicados.entries()) {
		await expect(tarjetas.nth(i).getByRole("link")).toHaveAttribute("href", `/productos/${slug}`)
		await expect(tarjetas.nth(i)).toContainText(nombre)
		await expect(tarjetas.nth(i)).toContainText(precio === null ? "Consultanos el precio" : "$")
	}
})

test("las fotos cargan y la home no baja el motor 3D", async ({ page }) => {
	let pesados: string[] = []
	page.on("response", async respuesta => {
		if (!/\.js(\?|$)/.test(respuesta.url())) return
		if ((await respuesta.text().catch(() => "")).includes("WebGLRenderer")) pesados.push(respuesta.url())
	})
	await page.goto("/")
	for (let foto of await page.locator("main img").all()) {
		await foto.scrollIntoViewIfNeeded()
		await expect.poll(() => foto.evaluate((imagen: HTMLImageElement) => imagen.naturalWidth)).toBeGreaterThan(0)
	}
	await page.waitForLoadState("networkidle")
	expect(pesados).toEqual([])
})

test("el link de WhatsApp va al número cargado y no aparece el login", async ({ page }) => {
	await page.goto("/")
	await expect(page.getByRole("banner").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${whatsapp}\\?text=`))
	await expect(page.locator("a[href*='/login'], a[href*='/admin']")).toHaveCount(0)
})

test("la home no desborda y es accesible", async ({ page }) => {
	for (let width of [320, 390, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 800 })
		await page.goto("/")
		await page.waitForLoadState("networkidle")
		let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
		expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
	}
	await page.emulateMedia({ reducedMotion: "reduce" })
	await page.goto("/")
	let { violations } = await new AxeBuilder({ page }).analyze()
	expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
})

test("una dirección que no existe da 404 con el header del sitio", async ({ page }) => {
	for (let ruta of ["/no-existe", "/productos/no-existe"]) {
		let respuesta = await page.goto(ruta)
		expect(respuesta!.status(), ruta).toBe(404)
		await expect(page.getByRole("link", { name: "Productos" })).toBeVisible()
	}
})

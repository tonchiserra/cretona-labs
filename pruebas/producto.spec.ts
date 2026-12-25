import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { expect, pedir, test } from "./base"

// Prueban el primer producto publicado, sea cual sea.
type Publicado = { slug: string, nombre: string, combinaciones: { nombre: string }[] }

let producto: Publicado
let whatsapp: string

test.use({ storageState: { cookies: [], origins: [] } })

test.beforeAll(async () => {
	let { datos } = await pedir("/rest/v1/productos?select=slug,nombre,combinaciones(nombre)&order=orden&combinaciones.order=orden&limit=1")
	producto = datos[0]
	whatsapp = (await pedir("/rest/v1/ajustes?select=whatsapp")).datos[0].whatsapp
})

test.beforeEach(() => test.skip(!producto, "No hay productos publicados."))

const abrir = (page: Page) => page.goto(`/productos/${producto.slug}`)
const cierre = (page: Page) => page.locator("[data-escena=cierre]").getByRole("link", { name: /WhatsApp/ })
const mensajeDe = async (page: Page) => new URL((await cierre(page).getAttribute("href"))!).searchParams.get("text")!

// Elige la última combinación y mira que el pedido la nombre.
const elegirLaUltima = async (page: Page) => {
	let ultima = producto.combinaciones.at(-1)!.nombre
	await page.getByRole("radio", { name: ultima }).check({ force: true })
	if (producto.combinaciones.length > 1) await expect.poll(() => mensajeDe(page)).toContain(` en ${ultima.charAt(0).toLowerCase()}${ultima.slice(1)}`)
}

test("la foto se ve enseguida y el 3D la reemplaza", async ({ page }) => {
	await abrir(page)
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(producto.nombre)
	await expect(page.locator("[data-escena=portada] img")).toBeVisible()
	await expect(page.locator("[data-modo=viva] canvas")).toBeVisible({ timeout: 20_000 })
})

test("elegir un color cambia el pedido, y el link va al número cargado", async ({ page }) => {
	await abrir(page)
	await elegirLaUltima(page)
	expect(await cierre(page).getAttribute("href")).toMatch(new RegExp(`^https://wa\\.me/${whatsapp}\\?text=`))
	let mensaje = await mensajeDe(page)
	expect(mensaje).toContain(producto.nombre)
	expect(mensaje).toContain(`/productos/${producto.slug}`)
	// El del header manda el mismo pedido.
	await expect(page.getByRole("banner").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", (await cierre(page).getAttribute("href"))!)
})

test("el botón para pedir se queda a la vista una buena parte del scroll", async ({ page }) => {
	await abrir(page)
	await expect(page.locator("[data-modo=viva]")).toBeVisible({ timeout: 20_000 })
	let desde = await page.locator("[data-escena=cierre]").evaluate(escena => escena.getBoundingClientRect().top + scrollY)
	for (let parte of [0.05, 0.3, 0.55]) {
		await page.evaluate(y => scrollTo(0, y), desde + parte * page.viewportSize()!.height)
		await expect(cierre(page)).toBeInViewport({ ratio: 1 })
		await expect(cierre(page)).toHaveCSS("opacity", "1")
	}
})

test("sin WebGL se ve todo con fotos y se puede pedir igual", async ({ page }) => {
	await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
	await abrir(page)
	await expect(page.locator("[data-modo=fija]")).toBeVisible()
	await expect(page.locator("[data-modo] canvas")).toHaveCount(0)
	await elegirLaUltima(page)
	await expect(cierre(page)).toBeVisible()
})

test("el soporte se muestra con una tablet, también sin WebGL", async ({ page }) => {
	let slug = "soporte-persiana"
	let { datos } = await pedir(`/rest/v1/productos?select=slug&slug=eq.${slug}`)
	test.skip(datos.length === 0, "El soporte no está publicado.")
	let uso = page.locator("[data-escena=uso]")

	await page.goto(`/productos/${slug}`)
	await expect(page.locator("[data-modo=viva]")).toBeVisible({ timeout: 20_000 })
	await page.evaluate(y => scrollTo(0, y), await uso.evaluate(escena => escena.getBoundingClientRect().top + scrollY + 40))
	await expect(uso.getByRole("heading")).toHaveCSS("opacity", "1")

	await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
	await page.goto(`/productos/${slug}`)
	await expect(page.locator("[data-modo=fija]")).toBeVisible()
	let foto = uso.getByRole("img", { name: /tablet/ })
	await foto.scrollIntoViewIfNeeded()
	await expect.poll(() => foto.evaluate((imagen: HTMLImageElement) => imagen.naturalWidth)).toBeGreaterThan(0)
})

test("con animaciones reducidas es accesible y no desborda", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" })
	for (let width of [320, 768, 1440]) {
		await page.setViewportSize({ width, height: 800 })
		await abrir(page)
		let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
		expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
	}
	let { violations } = await new AxeBuilder({ page }).analyze()
	expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
})

test("de la grilla al producto y vuelta, sin errores en la consola", async ({ page }) => {
	let errores: string[] = []
	page.on("console", mensaje => mensaje.type() === "error" && errores.push(mensaje.text()))
	page.on("pageerror", error => errores.push(String(error)))
	await page.goto("/")
	await page.locator(`#productos a[href="/productos/${producto.slug}"]`).click()
	await page.waitForURL(`/productos/${producto.slug}`)
	await expect(page.locator("[data-modo=viva]")).toBeVisible({ timeout: 20_000 })
	await page.goBack()
	await expect(page.locator("#productos")).toBeVisible()
	expect(errores).toEqual([])
})

test("al compartirlo sale su nombre y su imagen", async ({ page, request }) => {
	await abrir(page)
	await expect(page).toHaveTitle(new RegExp(producto.nombre))
	let imagen = await page.locator("meta[property='og:image']").first().getAttribute("content")
	let respuesta = await request.get(new URL(imagen!).pathname + new URL(imagen!).search)
	expect(respuesta.status()).toBe(200)
	expect(respuesta.headers()["content-type"]).toMatch(/^image\//)
})

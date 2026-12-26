import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { FILAMENTOS } from "../lib/catalogo/colores"
import { expect, pedir, test } from "./base"

// Prueban el primer producto publicado, sea cual sea.
type Publicado = { slug: string, nombre: string, partes: { nombre: string }[] }

let producto: Publicado
let colores: string[]
let whatsapp: string

test.use({ storageState: { cookies: [], origins: [] } })

test.beforeAll(async () => {
	let { datos } = await pedir("/rest/v1/productos?select=slug,nombre,partes(nombre)&order=orden&partes.order=orden&limit=1")
	producto = datos[0]
	;({ whatsapp, colores } = (await pedir("/rest/v1/ajustes?select=whatsapp,colores")).datos[0])
})

test.beforeEach(() => test.skip(!producto, "No hay productos publicados."))

const abrir = (page: Page) => page.goto(`/productos/${producto.slug}`)
const cierre = (page: Page) => page.locator("[data-escena=cierre]").getByRole("link", { name: /WhatsApp/ })
const mensajeDe = async (page: Page) => new URL((await cierre(page).getAttribute("href"))!).searchParams.get("text")!

// Pinta todas las partes con cada color que hay, y mira que el pedido lo nombre.
const pintarTodo = async (page: Page) => {
	let escena = page.locator("[data-escena=colores]")
	for (let color of colores) {
		for (let { nombre } of producto.partes) {
			if (producto.partes.length > 1) await escena.getByRole("radio", { name: nombre, exact: true }).check({ force: true })
			await escena.locator(`input[value="${color}"]`).check({ force: true })
		}
		let nombre = await escena.locator("label", { has: page.locator(`input[value="${color}"]`) }).innerText()
		await expect.poll(() => mensajeDe(page)).toContain(`: ${producto.nombre}, en ${nombre.trim().toLowerCase()}.`)
	}
}

test("la foto se ve enseguida y el 3D la reemplaza", async ({ page }) => {
	await abrir(page)
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(producto.nombre)
	await expect(page.locator("[data-escena=portada] img")).toBeVisible()
	await expect(page.locator("[data-modo=viva] canvas")).toBeVisible({ timeout: 20_000 })
})

test("elegir un color cambia el pedido, y el link va al número cargado", async ({ page }) => {
	await abrir(page)
	await pintarTodo(page)
	expect(await cierre(page).getAttribute("href")).toMatch(new RegExp(`^https://wa\\.me/${whatsapp}\\?text=`))
	let mensaje = await mensajeDe(page)
	expect(mensaje).toContain(producto.nombre)
	expect(mensaje).toContain(`/productos/${producto.slug}`)
	// El del header manda el mismo pedido.
	await expect(page.getByRole("banner").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", (await cierre(page).getAttribute("href"))!)
})

test("están todos los colores, y los que no hay salen agotados y no se pueden elegir", async ({ page }) => {
	await abrir(page)
	let escena = page.locator("[data-escena=colores]")
	let opciones = escena.locator("input[name^=color-]")
	await expect(opciones).toHaveCount(FILAMENTOS.length)
	// Primero los que hay.
	expect(await opciones.evaluateAll((todas, cuantos) => todas.slice(0, cuantos).map(opcion => (opcion as HTMLInputElement).value).toSorted(), colores.length)).toEqual(colores.toSorted())
	for (let { nombre, color } of FILAMENTOS) {
		let hay = colores.includes(color)
		let opcion = escena.locator(`input[value="${color}"]`)
		await expect(opcion).toBeEnabled({ enabled: hay })
		await expect(opcion).toHaveAccessibleName(hay ? nombre : `${nombre}, agotado`)
	}
})

test("se ven las tres medidas, cada una con su línea y adentro de la pantalla", async ({ page }) => {
	let { datos: [{ alto_mm, ancho_mm, profundo_mm }] } = await pedir(`/rest/v1/productos?slug=eq.${producto.slug}&select=alto_mm,ancho_mm,profundo_mm`)
	let enCm = [alto_mm, ancho_mm, profundo_mm].map(mm => `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(mm / 10)} cm`)
	await abrir(page)
	await expect(page.locator("[data-modo=viva]")).toBeVisible({ timeout: 20_000 })
	await page.evaluate(() => {
		let { top, height } = document.querySelector("[data-escena=medidas]")!.getBoundingClientRect()
		scrollTo(0, top + scrollY + (height - innerHeight) / 2)
	})
	let marcas = page.locator("[data-de=medidas]")
	await expect(marcas).toHaveAttribute("data-activa", "")
	await expect(marcas.locator("p")).toHaveText(enCm)
	await expect(marcas.locator("line")).toHaveCount(3)
	// Cuando la pieza termina de acomodarse.
	await page.waitForTimeout(1500)
	for (let numero of await marcas.locator("b").all()) await expect(numero).toBeInViewport({ ratio: 1 })
	let largos = await marcas.locator("line").evaluateAll(lineas => lineas.map(linea => (linea as SVGLineElement).getBoundingClientRect()).map(({ width, height }) => Math.hypot(width, height)))
	for (let largo of largos) expect(largo).toBeGreaterThan(40)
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
	await pintarTodo(page)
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

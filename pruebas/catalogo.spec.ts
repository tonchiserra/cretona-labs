import AxeBuilder from "@axe-core/playwright"
import { expect, pedir, test } from "./base"

// Comparan la web con lo que haya publicado en ese momento, así sirven con cualquier producto.
type Publicado = { slug: string, nombre: string, precio: number | null, precio_anterior: number | null }

let publicados: Publicado[]
let whatsapp: string

test.use({ storageState: { cookies: [], origins: [] } })

test.beforeAll(async () => {
	publicados = (await pedir("/rest/v1/productos?select=slug,nombre,precio,precio_anterior&order=orden")).datos
	whatsapp = (await pedir("/rest/v1/ajustes?select=whatsapp")).datos[0].whatsapp
})

test("la home muestra todo lo publicado, en orden y con su precio", async ({ page }) => {
	await page.goto("/")
	let tarjetas = page.locator("#productos").getByRole("listitem")
	await expect(tarjetas).toHaveCount(publicados.length)
	for (let [i, { slug, nombre, precio, precio_anterior }] of publicados.entries()) {
		await expect(tarjetas.nth(i).getByRole("link")).toHaveAttribute("href", `/productos/${slug}`)
		await expect(tarjetas.nth(i)).toContainText(nombre)
		await expect(tarjetas.nth(i)).toContainText(precio === null ? "Consultanos el precio" : "$")
		// El tachado aparece solo si hay oferta.
		await expect(tarjetas.nth(i).locator("del")).toHaveCount(precio_anterior === null ? 0 : 1)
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
	expect(pesados).toEqual([])
})

test("en la portada pasa el día y al final se prende la lámpara", async ({ page }) => {
	await page.goto("/")
	let portada = page.locator("[data-portada]")
	await expect(portada).toHaveAttribute("data-fondo", "muro")
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
	await page.evaluate(() => scrollTo({ top: document.querySelector("[data-portada]")!.clientHeight - innerHeight, behavior: "instant" }))
	await expect(portada).toHaveAttribute("data-fondo", "noche", { timeout: 15_000 })
	// Y vuelve a ser de día al subir.
	await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
	await expect(portada).toHaveAttribute("data-fondo", "muro")
})

test("la portada muestra los primeros seis de la lista, en orden, y llevan a su producto", async ({ page }) => {
	let piezas = page.getByRole("list", { name: "Productos de la foto" })
	await page.goto("/")
	let destinos = await piezas.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href")!))
	expect(destinos).toEqual(publicados.slice(0, 6).map(({ slug }) => `/productos/${slug}`))
	for (let destino of destinos) {
		await page.goto("/")
		// Un clic de verdad en el medio de la pieza: falla si algo la tapa.
		await piezas.locator(`a[href="${destino}"]`).click()
		await page.waitForURL(`**${destino}`)
	}
})

test("al pasar por una pieza se ilumina y dice qué es", async ({ page, isMobile }) => {
	test.skip(isMobile, "Con el dedo no hay hover.")
	await page.goto("/")
	let pieza = page.getByRole("list", { name: "Productos de la foto" }).getByRole("listitem").first()
	test.skip(await pieza.count() === 0, "Ningún producto de la foto está publicado.")
	let [sombra, etiqueta] = [pieza.locator("> span").first(), pieza.locator("> span").last()]
	await expect(sombra).toHaveCSS("opacity", "0")
	await pieza.getByRole("link").hover()
	await expect(sombra).toHaveCSS("opacity", "1")
	await expect(etiqueta).toHaveCSS("opacity", "1")
	await page.getByRole("heading", { level: 1 }).hover()
	await expect(sombra).toHaveCSS("opacity", "0")
	// Con el teclado pasa lo mismo.
	await pieza.getByRole("link").focus()
	await page.keyboard.press("Shift+Tab")
	await page.keyboard.press("Tab")
	await expect(sombra).toHaveCSS("opacity", "1")
})

test("las zonas de la portada calzan con la foto en cualquier pantalla", async ({ page }) => {
	await page.goto("/")
	for (let [width, height] of [[1440, 900], [1024, 768], [1920, 700], [844, 390], [390, 844], [768, 1024], [320, 568]]) {
		await page.setViewportSize({ width, height })
		let corrida = await page.evaluate(() => {
			let foto = document.querySelector<HTMLImageElement>("[data-portada] picture img")!
			let zonas = document.querySelector("[data-portada] ul")!.getBoundingClientRect()
			let caja = foto.getBoundingClientRect()
			let proporcion = matchMedia("(orientation: portrait)").matches ? 9 / 16 : 16 / 9
			let [x, y] = getComputedStyle(foto).objectPosition.split(" ").map(lado => parseFloat(lado) / 100)
			let ancho = Math.max(caja.width, caja.height * proporcion)
			let esperada = [caja.left + (caja.width - ancho) * x, caja.top + (caja.height - ancho / proporcion) * y, ancho]
			return Math.max(...[zonas.left, zonas.top, zonas.width].map((lado, i) => Math.abs(lado - esperada[i])))
		})
		expect(corrida, `a ${width} x ${height}`).toBeLessThan(1.5)
	}
})

test("si los cuadros del día no cargan, la portada queda como al principio", async ({ page }) => {
	await page.route(/\/portada\/.+\/(ancho|angosto)-\d+\.webp$/, ruta => ruta.abort())
	await page.goto("/")
	await page.evaluate(() => scrollTo({ top: innerHeight, behavior: "instant" }))
	await page.waitForTimeout(800)
	await expect(page.locator("[data-portada]")).toHaveAttribute("data-fondo", "muro")
	await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1")
})

test("las muestras de una tarjeta cambian su foto", async ({ page }) => {
	await page.goto("/")
	let tarjeta = page.locator("#productos").getByRole("listitem").filter({ has: page.getByRole("radio") }).first()
	test.skip(await tarjeta.count() === 0, "Ningún producto tiene más de una combinación.")
	await tarjeta.getByRole("radio").nth(1).check({ force: true })
	await expect(tarjeta.locator("img").nth(1)).toHaveCSS("opacity", "1")
	await expect(tarjeta.locator("img").first()).toHaveCSS("opacity", "0")
})

test("en la home no se ofrece ningún color agotado", async ({ page }) => {
	let { datos: [{ colores }] } = await pedir("/rest/v1/ajustes?select=colores")
	let { datos } = await pedir("/rest/v1/productos?select=slug,combinaciones(nombre,colores)&combinaciones.order=orden")
	await page.goto("/")
	for (let { slug, combinaciones } of datos as { slug: string, combinaciones: { nombre: string, colores: string[] }[] }[]) {
		let hay = combinaciones.filter(combinacion => combinacion.colores.every(color => colores.includes(color)))
		let tarjeta = page.locator("#productos").getByRole("listitem").filter({ has: page.locator(`a[href="/productos/${slug}"]`) })
		await expect(tarjeta.locator("img"), slug).toHaveCount(Math.max(1, hay.length))
		await expect(tarjeta.getByRole("radio"), slug).toHaveCount(hay.length > 1 ? hay.length : 0)
	}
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
		let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
		expect(sobra, `a ${width} px`).toBeLessThanOrEqual(0)
	}
	await page.emulateMedia({ reducedMotion: "reduce" })
	await page.goto("/")
	let { violations } = await new AxeBuilder({ page }).analyze()
	expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([])
})

// De un producto que no existe no se mira el 404: en Vercel sale siempre, pero next start contesta 200 la primera
// vez, porque ya empezó a mandar la página. En los dos casos lleva noindex.
test("una dirección que no existe avisa, no se indexa y conserva el header", async ({ page }) => {
	for (let ruta of ["/no-existe", "/productos/no-existe"]) {
		let respuesta = await page.goto(ruta)
		if (ruta === "/no-existe") expect(respuesta!.status()).toBe(404)
		await expect(page.locator("meta[name=robots][content*=noindex]").first(), ruta).toBeAttached()
		await expect(page.getByRole("heading", { level: 1 }), ruta).toHaveText("Esta página no existe")
		await expect(page.getByRole("banner").getByRole("link", { name: "Productos" })).toBeVisible()
	}
})

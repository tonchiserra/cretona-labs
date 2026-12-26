import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { asentar, expect, pedir, test } from "./base"

test.use({ rol: "admin" })

const PRODUCTO = `Prueba ${randomUUID().slice(0, 8)}`

// Un cubo en STL binario, con Z para arriba como lo exporta cualquier programa. Las medidas van en mm.
const cubo = (nombre: string, ancho: number, alto: number) => {
	let puntos = Array.from({ length: 8 }, (_, i) => [i & 1 ? ancho : 0, i & 2 ? ancho : 0, i & 4 ? alto : 0])
	let caras = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
	let triangulos = caras.flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]])
	let datos = Buffer.alloc(84 + triangulos.length * 50)
	datos.writeUInt32LE(triangulos.length, 80)
	triangulos.forEach((triangulo, i) => triangulo.forEach((punto, j) => puntos[punto].forEach((valor, k) => {
		datos.writeFloatLE(valor, 84 + i * 50 + 12 + j * 12 + k * 4)
	})))
	return { name: nombre, mimeType: "model/stl", buffer: datos }
}

// Por si una prueba se corta a la mitad: lo que haya creado esta corrida no queda en la base.
test.afterAll(async ({ cuenta: { token } }) => {
	let { datos } = await pedir(`/rest/v1/productos?select=id&nombre=eq.${encodeURIComponent(PRODUCTO)}`, { token })
	for (let { id } of datos) {
		let { datos: archivos } = await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `productos/${id}` } })
		if (archivos.length > 0) await pedir("/storage/v1/object/catalogo", { token, metodo: "DELETE", cuerpo: { prefixes: archivos.map(({ name }: { name: string }) => `productos/${id}/${name}`) } })
		await pedir(`/rest/v1/productos?id=eq.${id}`, { token, metodo: "DELETE" })
	}
})

// La portada de la web es una sola: que el producto de prueba no termine ahí. Las fotos se hacen, pero la subida queda
// esperando y nunca se guarda.
const SUBIDA_DE_PORTADA = /\/upload\/sign\/catalogo\/portada\//

test.beforeEach(async ({ page }) => page.route(SUBIDA_DE_PORTADA, () => {}))

test("el admin llega al catálogo desde el menú y ve todo, con su estado", async ({ page, cuenta }) => {
	let { datos } = await pedir("/rest/v1/productos?select=nombre,publicado&order=orden", { token: cuenta.token })
	await page.goto("/admin")
	await page.getByRole("link", { name: "Catálogo" }).click()
	await page.waitForURL("/admin/catalogo")
	await expect(page.getByRole("link", { name: "Catálogo" })).toHaveAttribute("aria-current", "page")
	for (let { nombre, publicado } of datos) {
		await expect(page.getByRole("listitem").filter({ has: page.getByText(nombre, { exact: true }) })).toContainText(publicado ? "Publicado" : "Borrador")
	}
})

test("las pantallas del catálogo no desbordan y son accesibles", async ({ page }) => {
	for (let ruta of ["/admin/catalogo", "/admin/catalogo/productos/nuevo", "/admin/catalogo/banners", "/admin/catalogo/ajustes"]) {
		for (let width of [320, 768, 1440]) {
			await page.setViewportSize({ width, height: 800 })
			await page.goto(ruta)
			await expect(page.getByRole("main")).toBeVisible()
			let sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
			expect(sobra, `${ruta} a ${width} px`).toBeLessThanOrEqual(0)
		}
		await page.waitForTimeout(600)
		let { violations } = await new AxeBuilder({ page }).analyze()
		expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]), ruta).toEqual([])
	}
})

test("un STL roto avisa y no crea nada", async ({ page }) => {
	await page.goto("/admin/catalogo/productos/nuevo")
	await asentar(page)
	await page.locator("input[type=file]").first().setInputFiles({ name: "roto.stl", mimeType: "model/stl", buffer: Buffer.from("esto no es un STL") })
	await expect(page.locator("form [role=alert]").first()).toBeVisible()
	await expect(page.locator("canvas")).toHaveCount(0)
})

// Una foto de verdad pesa y mide otra cosa: esta alcanza para ver que se prepara, se sube y se muestra.
const foto = async (page: Page, nombre: string, ancho: number, alto: number) => {
	let base64 = await page.evaluate(([ancho, alto]) => {
		let lienzo = document.createElement("canvas")
		Object.assign(lienzo, { width: ancho, height: alto })
		let pincel = lienzo.getContext("2d")!
		pincel.fillStyle = "#8a9a7b"
		pincel.fillRect(0, 0, ancho, alto)
		return lienzo.toDataURL("image/jpeg").split(",")[1]
	}, [ancho, alto])
	return { name: nombre, mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") }
}

test("se carga un producto con dos STL, se publica, se ve en la web y se borra", async ({ page, cuenta: { token }, browserName }) => {
	test.skip(browserName === "webkit", "Safari no genera WebP: el panel avisa que uses Chrome.")
	test.setTimeout(90_000)

	await page.goto("/admin/catalogo/productos/nuevo")
	await page.getByLabel("Nombre", { exact: true }).fill(PRODUCTO)
	await page.locator("input[type=file]").first().setInputFiles([cubo("base.stl", 60, 40), cubo("tapa.stl", 80, 20)])
	await expect(page.locator("canvas")).toBeVisible({ timeout: 20_000 })
	// 80 de ancho por la tapa, y 60 de alto porque se apilan.
	await expect(page.getByText("8 cm de ancho, 6 cm de alto")).toBeVisible()

	// Un color por parte, y nada más que elegir.
	await page.getByRole("group", { name: "Tapa" }).getByRole("radio", { name: "Naranja", exact: true }).check({ force: true })
	await expect(page.getByText("Naranja con base en blanco")).toBeVisible()

	// Una oferta al revés avisa y no se guarda.
	await page.getByLabel("Precio", { exact: true }).fill("20.000")
	await page.getByLabel("Precio anterior").fill("15.000")
	await page.getByRole("button", { name: "Publicar" }).click()
	await expect(page.locator("form [role=alert]").filter({ hasText: "El precio anterior tiene que ser mayor" })).toBeVisible()
	await page.getByLabel("Precio anterior").fill("30.000")

	// Una más grande que el máximo, que se achica, y otra que queda como está. La segunda pasa a ser la primera.
	await page.locator("input[data-campo=fotos]").setInputFiles([await foto(page, "ancha.jpg", 3000, 2000), await foto(page, "alta.jpg", 600, 800)])
	await expect(page.getByRole("img", { name: "Foto 2" })).toBeVisible()
	await page.getByRole("button", { name: "Adelantar la foto 2" }).click()

	await page.getByRole("button", { name: "Publicar" }).click()
	await expect(page.getByRole("status").filter({ hasText: "Publicado." })).toBeVisible({ timeout: 40_000 })
	await page.waitForURL(/\/admin\/catalogo\/productos\/[0-9a-f-]{36}$/)
	let id = page.url().split("/").at(-1)!

	let { datos: [fila] } = await pedir(`/rest/v1/productos?id=eq.${id}&select=slug,publicado,alto_mm,foto,partes(modelo,color),fotos(ancho,alto)&partes.order=orden&fotos.order=orden`, { token })
	expect(fila).toMatchObject({ publicado: true, alto_mm: 60 })
	expect(fila.partes).toHaveLength(2)
	expect(fila.partes[1].color).toBe("#ff6a13")
	expect(fila.foto).toContain(id)
	expect(fila.fotos).toEqual([{ ancho: 600, alto: 800 }, { ancho: 2400, alto: 1600 }])

	// La web lo muestra enseguida, sin volver a publicar el sitio.
	let respuesta = await page.goto(`/productos/${fila.slug}`)
	expect(respuesta!.status()).toBe(200)
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(PRODUCTO)
	let portada = page.locator("[data-escena=portada]")
	await expect(portada.locator("del")).toContainText("$30.000")
	await expect(portada.locator("ins")).toContainText("$20.000")
	await expect(page.locator("[data-modo=viva] canvas")).toBeVisible({ timeout: 20_000 })

	// Como quedó entre los primeros seis, el panel empieza a rehacer la portada. Si se mueve, arranca de nuevo.
	await page.goto("/admin/catalogo")
	let aviso = page.getByRole("status").filter({ hasText: "Actualizando la portada" })
	await expect(aviso).toBeVisible({ timeout: 10_000 })
	await page.getByRole("button", { name: `Subir ${PRODUCTO}` }).click()
	await expect(aviso).toBeHidden()
	await expect(aviso).toBeVisible({ timeout: 10_000 })
	await page.goto(`/productos/${fila.slug}`)

	// Las fotos reales van en la última sección.
	let ultima = page.locator("main > section").last()
	await expect(ultima.getByRole("heading")).toHaveText("Ver fotos reales")
	await expect(ultima.getByRole("img")).toHaveCount(2)
	for (let imagen of await ultima.getByRole("img").all()) {
		await imagen.scrollIntoViewIfNeeded()
		await expect.poll(() => imagen.evaluate((una: HTMLImageElement) => una.naturalWidth)).toBeGreaterThan(0)
	}

	// Al sacar una, su archivo se borra también del bucket.
	await page.goto(`/admin/catalogo/productos/${id}`)
	await expect(page.locator("canvas")).toBeVisible({ timeout: 20_000 })
	await page.getByRole("button", { name: "Sacar la foto 1" }).click()
	await page.getByRole("button", { name: "Guardar", exact: true }).click()
	await expect(page.getByRole("status").filter({ hasText: "Guardado." })).toBeVisible({ timeout: 40_000 })
	expect((await pedir(`/rest/v1/fotos?producto_id=eq.${id}&select=ancho`, { token })).datos).toEqual([{ ancho: 2400 }])
	// Dos modelos, la foto de la pieza y la real que quedó.
	expect((await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `productos/${id}` } })).datos).toHaveLength(4)

	await page.getByRole("button", { name: "Borrar producto" }).click()
	await page.getByRole("button", { name: "Sí, borralo" }).click()
	await page.waitForURL("/admin/catalogo")
	expect((await pedir(`/rest/v1/productos?id=eq.${id}`, { token })).datos).toEqual([])
	expect((await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `productos/${id}` } })).datos).toEqual([])
	await page.goto(`/productos/${fila.slug}`)
	await expect(page.getByText(PRODUCTO)).toHaveCount(0)
	await expect(page.locator("meta[name=robots][content*=noindex]").first()).toBeAttached()
})

test("cuando la portada queda vieja, el panel la rehace sola", async ({ page, cuenta: { token }, browserName }) => {
	test.skip(browserName === "webkit", "Safari no genera WebP: el panel avisa que uses Chrome.")
	test.setTimeout(150_000)
	let traer = async () => (await pedir("/rest/v1/portada?select=carpeta,firma,piezas", { token })).datos[0]
	let contar = async (carpeta: string) => (await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `portada/${carpeta}`, limit: 200 } })).datos.length

	// Se marca como vieja sin cambiar nada de la lista: las fotos nuevas salen iguales a las que había.
	let antes = await traer()
	let ids = (filas: { [clave: string]: string }[], clave: string) => filas.map(fila => fila[clave])
	let { datos: publicados } = await pedir("/rest/v1/productos?select=id&publicado=is.true&order=orden&limit=6", { token })
	expect(ids(publicados, "id"), "La portada no está al día, o hay otra prueba con productos publicados.").toEqual(ids(antes.piezas, "producto"))
	await pedir("/rest/v1/portada?id=is.true", { token, metodo: "PATCH", cuerpo: { firma: "" } })
	try {
		// Si se corta la subida, avisa y queda la de antes.
		await page.route(SUBIDA_DE_PORTADA, ruta => ruta.abort())
		await page.goto("/admin/catalogo")
		await expect(page.getByRole("alert").filter({ hasText: "No pude actualizar la portada" })).toBeVisible({ timeout: 60_000 })
		expect((await traer()).carpeta).toBe(antes.carpeta)

		await page.unrouteAll()
		await page.getByRole("button", { name: "Probar de nuevo" }).click()
		await expect(page.getByRole("status").filter({ hasText: "ya está actualizada" })).toBeVisible({ timeout: 90_000 })
		let despues = await traer()
		expect(despues.carpeta).not.toBe(antes.carpeta)
		expect(despues.firma).toBe(antes.firma)
		expect(ids(despues.piezas, "producto")).toEqual(ids(antes.piezas, "producto"))
		// Las dos tapas y los dos días. La anterior sigue, por si alguien tiene la home abierta.
		expect(await contar(despues.carpeta)).toBe(68)
		expect(await contar(antes.carpeta)).toBe(68)
		let carpetas = (await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: "portada" } })).datos
		expect(carpetas).toHaveLength(2)

		// La home ya usa las nuevas.
		await page.goto("/")
		await expect(page.locator("[data-portada] picture img")).toHaveAttribute("src", new RegExp(despues.carpeta))
	} finally {
		// Si algo falló a la mitad, no queda marcada como vieja.
		if ((await traer()).firma === "") await pedir("/rest/v1/portada?id=is.true", { token, metodo: "PATCH", cuerpo: { firma: antes.firma } })
	}
})

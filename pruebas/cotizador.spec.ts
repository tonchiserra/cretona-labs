import { expect, pedir, test } from "./base"

test("sin el precio del kilo no inventa un precio", async ({ page }) => {
	await page.goto("/admin/cotizador")
	await page.getByLabel("Filamento").first().fill("100")
	await expect(page.getByText("Falta el precio del kilo.").first()).toBeVisible()
	await expect(page.getByRole("list", { name: "Qué hay adentro del precio" })).toHaveCount(0)
})

test("calcula el precio y las capas suman exacto", async ({ page }) => {
	await page.goto("/admin/cotizador")
	let costos = page.getByRole("form", { name: "Tus costos" })
	await costos.getByLabel("Filamento").fill("20.000")
	await page.getByLabel("Filamento").first().fill("100")
	await page.getByLabel("Horas de impresión").fill("4")
	await page.getByLabel("Tu tiempo").fill("15")
	await page.getByLabel("Extras").fill("500")
	await expect(page.getByText("todavía no cuenta la luz y tu tiempo")).toBeVisible()

	await costos.getByLabel("Luz").fill("200")
	await costos.getByLabel("Tu trabajo").fill("6000")
	await costos.getByLabel("Comisión de venta").fill("6,29")
	await expect(page.getByText("$11.200", { exact: true }).first()).toBeVisible()
	await expect(page.getByText("y te quedan $5.271 de ganancia.")).toBeVisible()
	await expect(page.getByText("todavía no cuenta")).toHaveCount(0)

	let capas = await page.getByRole("list", { name: "Qué hay adentro del precio" }).getByRole("listitem").allInnerTexts()
	expect(capas).toHaveLength(7)
	let suma = capas.reduce((total, capa) => total + Number(capa.split("$")[1].replace(/\D/g, "")), 0)
	expect(suma).toBe(11200)
})

test("los costos quedan guardados y la pieza sobrevive al ir y volver", async ({ page, cuenta }) => {
	await page.goto("/admin/cotizador")
	let costos = page.getByRole("form", { name: "Tus costos" })
	await costos.getByLabel("Filamento").fill("22.500")
	await page.getByLabel("Ganancia sobre el costo").fill("150")
	await costos.getByRole("button", { name: "Guardar costos" }).click()
	await expect(costos.getByRole("status")).toHaveText("Costos guardados.")
	await page.getByLabel("Filamento").first().fill("80")

	await page.getByRole("link", { name: "Balance" }).click()
	await expect(page.getByRole("heading", { name: "Movimientos" })).toBeVisible()
	await page.getByRole("link", { name: "Cotizador" }).click()
	await page.waitForURL("/admin/cotizador")
	await expect(page.getByLabel("Filamento").first()).toHaveValue("80")

	await page.reload()
	await expect(page.getByLabel("Ganancia sobre el costo")).toHaveValue("150")
	let { datos } = await pedir("/rest/v1/costos?select=precio_kilo,ganancia_pct", { token: cuenta.token })
	expect(datos).toEqual([{ precio_kilo: 22500, ganancia_pct: 150 }])
})

test("rechaza costos que no tienen sentido", async ({ page }) => {
	await page.goto("/admin/cotizador")
	let costos = page.getByRole("form", { name: "Tus costos" })
	let guardar = costos.getByRole("button", { name: "Guardar costos" })
	await costos.getByLabel("Comisión de venta").fill("100")
	await guardar.click()
	await expect(costos.getByRole("status")).toHaveText("La comisión tiene que ser menor al 100 %.")
	await costos.getByLabel("Comisión de venta").fill("0")
	await costos.getByLabel("Vida útil").fill("0")
	await guardar.click()
	await expect(costos.getByRole("status")).toContainText("al menos una hora")
	await costos.getByLabel("Filamento").fill("mucho")
	await expect(costos.getByText("Poné solo números")).toBeVisible()
})

test("un costo ilegible no se guarda como vacío", async ({ page, cuenta }) => {
	await pedir(`/rest/v1/costos?user_id=eq.${cuenta.id}`, { token: cuenta.token, metodo: "PATCH", cuerpo: { precio_kilo: 20000 } })
	await page.goto("/admin/cotizador")
	await page.waitForLoadState("networkidle")
	await page.getByText("Tus costos", { exact: true }).click()
	let costos = page.getByRole("form", { name: "Tus costos" })
	await costos.getByLabel("Filamento").fill("20mil")
	await costos.getByRole("button", { name: "Guardar costos" }).click()
	await expect(costos.getByRole("status")).not.toHaveText("")
	let { datos } = await pedir("/rest/v1/costos?select=precio_kilo", { token: cuenta.token })
	expect(datos).toEqual([{ precio_kilo: 20000 }])
})

test("la ganancia se maneja con el teclado", async ({ page }) => {
	await page.goto("/admin/cotizador")
	await page.waitForLoadState("networkidle")
	let control = page.getByLabel("Ganancia sobre el costo")
	await control.focus()
	await page.keyboard.press("ArrowRight")
	await expect(control).toHaveValue("105")
})

test("con mala señal no se pierde lo que tocás antes de que cargue todo", async ({ page, cuenta, browserName }) => {
	test.skip(browserName === "webkit", "En Safari los campos aparecen recién cuando ya cargó el JavaScript")
	await pedir(`/rest/v1/costos?user_id=eq.${cuenta.id}`, { token: cuenta.token, metodo: "PATCH", cuerpo: { precio_kilo: 20000 } })
	let soltar = () => {}
	let senial = new Promise<void>(listo => { soltar = listo })
	await page.route("**/*.js*", async ruta => {
		await senial
		await ruta.continue()
	})
	await page.goto("/admin/cotizador", { waitUntil: "commit" })
	await page.getByLabel("Filamento").first().fill("100")
	await page.getByLabel("Ganancia sobre el costo").fill("200")
	await page.getByText("Tus costos", { exact: true }).click()
	soltar()
	await expect(page.getByText("y te quedan")).toBeVisible()
	await expect(page.getByLabel("Filamento").first()).toHaveValue("100")
	await expect(page.getByLabel("Ganancia sobre el costo")).toHaveValue("200")
	await expect(page.getByRole("button", { name: "Guardar costos" })).toBeVisible()
})

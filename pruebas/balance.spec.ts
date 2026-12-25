import { expect, pedir, test } from "./base"

test.beforeEach(async ({ page }) => {
	await page.goto("/admin")
	await expect(page.getByText("−$851.900").first()).toBeVisible()
})

test("arranca con la impresora cargada", async ({ page }) => {
	await expect(page.getByText("Te falta esto para salir hecho.")).toBeVisible()
	await expect(page.getByRole("listitem")).toHaveCount(1)
	await expect(page.getByRole("listitem")).toContainText("Impresora Bambu Lab A1")
	await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "0")
})

test("anotar un ingreso actualiza el saldo, la onda y la lista, y queda guardado", async ({ page, cuenta }) => {
	await page.getByRole("button", { name: "Anotar movimiento" }).click()
	await expect(page.getByLabel("Monto")).toBeFocused()
	await page.getByRole("radio", { name: "Entró" }).check()
	await page.getByLabel("Monto").fill("212.975,50")
	await page.getByLabel("¿En qué o de qué?").fill("Tres floreros")
	await page.getByRole("button", { name: "Anotar", exact: true }).click()

	await expect(page.getByRole("status")).toHaveText("Anotado.")
	await expect(page.getByText("−$638.924")).toBeVisible()
	await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "25")
	await expect(page.getByRole("listitem").first()).toContainText("Tres floreros")
	await expect(page.getByRole("button", { name: "Anotar movimiento" })).toBeFocused()

	await page.reload()
	await expect(page.getByText("−$638.924")).toBeVisible()
	let { datos } = await pedir("/rest/v1/movimientos?select=monto&tipo=eq.ingreso", { token: cuenta.token })
	expect(datos).toEqual([{ monto: 212975.5 }])
})

test("un monto inválido avisa y no borra lo que ya escribiste", async ({ page }) => {
	await page.getByRole("button", { name: "Anotar movimiento" }).click()
	await page.getByLabel("¿En qué o de qué?").fill("Filamento")
	for (let malo of ["cero", "0", "-500"]) {
		await page.getByLabel("Monto").fill(malo)
		await page.getByRole("button", { name: "Anotar", exact: true }).click()
		await expect(page.getByRole("form").getByRole("alert")).toContainText("mayor a cero")
	}
	await expect(page.getByLabel("¿En qué o de qué?")).toHaveValue("Filamento")
	await expect(page.getByRole("listitem")).toHaveCount(1)
})

test("se puede corregir un movimiento", async ({ page }) => {
	await page.getByRole("button", { name: /Corregir: .*Impresora/ }).click()
	await expect(page.getByLabel("Monto")).toHaveValue("851.900")
	await page.getByLabel("Monto").fill("800.000")
	await page.getByRole("button", { name: "Guardar cambios" }).click()
	await expect(page.getByRole("status")).toHaveText("Cambios guardados.")
	await expect(page.getByText("−$800.000").first()).toBeVisible()
	await expect(page.getByRole("listitem")).toHaveCount(1)
})

test("borrar pide confirmación", async ({ page }) => {
	await page.getByRole("button", { name: /Corregir: .*Impresora/ }).click()
	await page.getByRole("button", { name: "Borrar" }).click()
	await expect(page.getByRole("listitem")).toHaveCount(1)
	await page.getByRole("button", { name: "Sí, borralo" }).click()
	await expect(page.getByRole("status")).toHaveText("Borrado.")
	await expect(page.getByRole("listitem")).toHaveCount(0)
	await expect(page.getByText("Todavía no anotaste nada.")).toBeVisible()
})

test("cancelar y Escape cierran sin guardar", async ({ page }) => {
	let abrir = page.getByRole("button", { name: "Anotar movimiento" })
	await abrir.click()
	await page.getByLabel("Monto").fill("99")
	await page.getByRole("button", { name: "Cancelar" }).click()
	await expect(abrir).toBeFocused()
	await abrir.click()
	await expect(page.getByLabel("Monto")).toHaveValue("")
	await page.keyboard.press("Escape")
	await expect(abrir).toBeFocused()
	await expect(page.getByRole("listitem")).toHaveCount(1)
})

test("el doble clic no anota dos veces", async ({ page, cuenta }) => {
	await page.getByRole("button", { name: "Anotar movimiento" }).click()
	await page.getByLabel("Monto").fill("1000")
	await page.getByLabel("¿En qué o de qué?").fill("Doble clic")
	await page.getByRole("button", { name: "Anotar", exact: true }).dblclick()
	await expect(page.getByRole("status")).toHaveText("Anotado.")
	let { datos } = await pedir("/rest/v1/movimientos?detalle=eq.Doble%20clic", { token: cuenta.token })
	expect(datos).toHaveLength(1)
})

test("la lista va de lo más nuevo a lo más viejo", async ({ page }) => {
	for (let [detalle, fecha] of [["Viejo", "2026-11-01"], ["Nuevo", "2026-12-15"]]) {
		await page.getByRole("button", { name: "Anotar movimiento" }).click()
		await page.getByLabel("Monto").fill("10")
		await page.getByLabel("¿En qué o de qué?").fill(detalle)
		await page.getByLabel("Fecha").fill(fecha)
		await page.getByRole("button", { name: "Anotar", exact: true }).click()
		await expect(page.getByRole("status")).toHaveText("Anotado.")
	}
	await expect(page.getByRole("listitem")).toContainText(["Nuevo", "Impresora", "Viejo"])
})

test("cambia la frase al quedar hecho y al pasar a ganancia", async ({ page, cuenta }) => {
	await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "ingreso", monto: 851900, detalle: "Ventas" } })
	await page.reload()
	await expect(page.getByText("Saliste hecho. Ni un peso arriba ni uno abajo.")).toBeVisible()
	await expect(page.getByRole("meter")).toHaveAttribute("aria-valuenow", "100")
	await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "ingreso", monto: 0.5, detalle: "Cincuenta centavos" } })
	await pedir("/rest/v1/movimientos", { token: cuenta.token, metodo: "POST", cuerpo: { tipo: "ingreso", monto: 100, detalle: "Otra" } })
	await page.reload()
	await expect(page.getByText("Ya recuperaste todo. Esto es ganancia.")).toBeVisible()
})

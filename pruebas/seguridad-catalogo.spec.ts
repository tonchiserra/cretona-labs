import { randomUUID } from "node:crypto"
import { API, CLAVE_PUBLICA, asentar, borrarCuenta, crearCuenta, entrar, expect, pedir, sacarRol, test, type Cuenta } from "./base"

const armarProducto = (cambios: object = {}) => {
	let id = randomUUID()
	let archivo = (extension: string) => `productos/${id}/${randomUUID()}.${extension}`
	return {
		id,
		slug: `prueba-${id}`,
		nombre: "Pieza de prueba",
		publicado: false,
		ancho_mm: 100,
		alto_mm: 200,
		profundo_mm: 100,
		partes: [{ nombre: "Cuerpo", modelo: archivo("glb"), superficie_mm2: 1000 }],
		combinaciones: [{ nombre: "Naranja", colores: ["#e8622c"], foto: archivo("webp") }],
		fotos: [{ archivo: archivo("webp"), ancho: 1200, alto: 900 }],
		...cambios
	}
}

const guardar = (datos: object, token?: string) => pedir("/rest/v1/rpc/guardar_producto", { token, metodo: "POST", cuerpo: { datos } })

const subir = (ruta: string, { token, tipo = "image/webp", pisar = false }: { token?: string, tipo?: string, pisar?: boolean }) => (
	fetch(`${API}/storage/v1/object/catalogo/${ruta}`, {
		method: "POST",
		headers: {
			apikey: CLAVE_PUBLICA,
			"Content-Type": tipo,
			"x-upsert": String(pisar),
			...(token && { Authorization: `Bearer ${token}` })
		},
		body: new Uint8Array([1, 2, 3])
	})
)

let duenia: Cuenta
let publicado = armarProducto({ publicado: true })
let borrador = armarProducto()

// Productos descartables de estas pruebas: acá sí se puede intentar romper algo.
const PROPIAS = {
	productos: `id=eq.${publicado.id}`,
	partes: `producto_id=eq.${publicado.id}`,
	combinaciones: `producto_id=eq.${publicado.id}`,
	fotos: `producto_id=eq.${publicado.id}`
}

// Banners, ajustes y portada son los de la web de verdad. Se intenta guardar lo mismo que ya tienen y borrar una fila
// que no existe: el permiso se prueba igual, y si fallara no se rompe nada.
const COMPARTIDAS = {
	banners: { filtro: "lugar=eq.principal", ninguna: "lugar=eq.no-existe", campo: "titulo" },
	ajustes: { filtro: "id=is.true", ninguna: "id=is.false", campo: "demora" },
	portada: { filtro: "id=is.true", ninguna: "id=is.false", campo: "firma" }
}

// Prueba todas las escrituras. "frenada" dice si la respuesta es la de alguien sin permiso.
const intentarTodo = async (token: string | undefined, frenada: (respuesta: { status: number, datos: unknown }) => boolean) => {
	for (let [tabla, filtro] of Object.entries(PROPIAS)) {
		for (let metodo of ["POST", "PATCH", "DELETE"]) {
			let respuesta = await pedir(`/rest/v1/${tabla}?${filtro}`, { token, metodo, cuerpo: tabla === "fotos" ? { ancho: 1 } : { nombre: "Hackeado" } })
			expect(frenada(respuesta), `${metodo} ${tabla}: ${respuesta.status}`).toBe(true)
		}
	}
	for (let [tabla, { filtro, ninguna, campo }] of Object.entries(COMPARTIDAS)) {
		let { datos: [fila] } = await pedir(`/rest/v1/${tabla}?${filtro}&select=${campo}`)
		let cambio = await pedir(`/rest/v1/${tabla}?${filtro}`, { token, metodo: "PATCH", cuerpo: fila })
		expect(frenada(cambio), `PATCH ${tabla}: ${cambio.status}`).toBe(true)
		// Borrar y crear acá no lo puede hacer nadie, ni el admin.
		expect((await pedir(`/rest/v1/${tabla}?${ninguna}`, { token, metodo: "DELETE" })).status, `DELETE ${tabla}`).toBeGreaterThanOrEqual(400)
		expect((await pedir(`/rest/v1/${tabla}`, { token, metodo: "POST", cuerpo: fila })).status, `POST ${tabla}`).toBeGreaterThanOrEqual(400)
	}
}

const nadaHackeado = async () => {
	for (let [tabla, filtro] of Object.entries(PROPIAS)) {
		let { datos } = await pedir(`/rest/v1/${tabla}?${filtro}`, { token: duenia.token })
		expect(datos, tabla).toHaveLength(1)
		expect(JSON.stringify(datos), tabla).not.toContain("Hackeado")
		if (tabla === "fotos") expect(datos[0].ancho).toBe(1200)
	}
}

test.beforeAll(async () => {
	duenia = await crearCuenta({ rol: "admin" })
	for (let producto of [publicado, borrador]) expect((await guardar(producto, duenia.token)).status).toBe(200)
})

test.afterAll(async () => {
	await pedir(`/rest/v1/productos?id=in.(${publicado.id},${borrador.id})`, { token: duenia.token, metodo: "DELETE" })
	await borrarCuenta(duenia)
})

test("ni el público ni otra cuenta ven los borradores", async ({ cuenta }) => {
	let ambos = `in.(${publicado.id},${borrador.id})`
	for (let token of [undefined, cuenta.token]) {
		expect((await pedir(`/rest/v1/productos?select=id&id=${ambos}`, { token })).datos).toEqual([{ id: publicado.id }])
		for (let tabla of ["partes", "combinaciones", "fotos"]) {
			let { datos } = await pedir(`/rest/v1/${tabla}?select=producto_id&producto_id=${ambos}`, { token })
			expect(datos, tabla).toEqual([{ producto_id: publicado.id }])
		}
	}
	let { datos } = await pedir(`/rest/v1/productos?select=id&id=${ambos}`, { token: duenia.token })
	expect(datos).toHaveLength(2)
})

test("sin sesión no se escribe nada del catálogo", async () => {
	await intentarTodo(undefined, ({ status }) => status >= 400)
	expect((await guardar(armarProducto())).status).toBeGreaterThanOrEqual(400)
	await nadaHackeado()
})

test("una cuenta sin rol admin no edita el catálogo", async ({ cuenta: { token } }) => {
	// Un update o delete que el RLS filtra no da error: no encuentra filas.
	await intentarTodo(token, ({ status, datos }) => status >= 400 || (Array.isArray(datos) && datos.length === 0))
	expect((await guardar({ ...publicado, nombre: "Hackeado" }, token)).status).toBeGreaterThanOrEqual(400)
	expect((await guardar(armarProducto(), token)).status).toBeGreaterThanOrEqual(400)
	await nadaHackeado()
})

test("nadie se puede dar el rol admin", async () => {
	let colada = await crearCuenta()
	await pedir("/auth/v1/user", { token: colada.token, metodo: "PUT", cuerpo: { data: { rol: "admin" }, app_metadata: { rol: "admin" } } })
	let { datos: sesion } = await pedir("/auth/v1/token?grant_type=refresh_token", { metodo: "POST", cuerpo: { refresh_token: colada.refresh } })
	let claims = JSON.parse(Buffer.from(sesion.access_token.split(".")[1], "base64url").toString())
	expect(claims.app_metadata.rol).toBeUndefined()
	expect((await guardar(armarProducto(), sesion.access_token)).status).toBeGreaterThanOrEqual(400)
	await borrarCuenta(colada)
})

test("a quien le sacan el rol deja de editar en el acto, aunque su sesión siga abierta", async () => {
	let ex = await crearCuenta({ rol: "admin" })
	try {
		let ve = async () => (await pedir(`/rest/v1/productos?select=id&id=eq.${borrador.id}`, { token: ex.token })).datos.length
		expect(await ve()).toBe(1)

		await sacarRol(ex)
		expect(await ve()).toBe(0)
		await intentarTodo(ex.token, ({ status, datos }) => status >= 400 || (Array.isArray(datos) && datos.length === 0))
		expect((await guardar(armarProducto(), ex.token)).status).toBeGreaterThanOrEqual(400)
		expect((await subir(`productos/${borrador.id}/${randomUUID()}.webp`, { token: ex.token })).status).toBeGreaterThanOrEqual(400)
		await nadaHackeado()
	} finally {
		await borrarCuenta(ex)
	}
})

test("solo el admin sube y borra archivos, y nunca se pisan", async ({ cuenta }) => {
	let ruta = `productos/${publicado.id}/${randomUUID()}.webp`
	for (let token of [undefined, cuenta.token]) expect((await subir(ruta, { token })).status).toBeGreaterThanOrEqual(400)
	expect((await subir(ruta, { token: duenia.token, tipo: "text/html" })).status).toBeGreaterThanOrEqual(400)

	expect((await subir(ruta, { token: duenia.token })).status).toBe(200)
	expect((await subir(ruta, { token: duenia.token, pisar: true })).status).toBeGreaterThanOrEqual(400)

	let archivo = `${API}/storage/v1/object/public/catalogo/${ruta}`
	expect((await fetch(archivo)).status).toBe(200)
	let borrar = (token: string) => pedir("/storage/v1/object/catalogo", { token, metodo: "DELETE", cuerpo: { prefixes: [ruta] } })
	await borrar(cuenta.token)
	expect((await fetch(`${archivo}?sigue`)).status).toBe(200)
	expect((await borrar(duenia.token)).datos).toHaveLength(1)
})

test("el público no puede listar los archivos", async ({ cuenta }) => {
	let ruta = `productos/${borrador.id}/${randomUUID()}.webp`
	expect((await subir(ruta, { token: duenia.token })).status).toBe(200)
	for (let token of [undefined, cuenta.token]) {
		let { datos } = await pedir("/storage/v1/object/list/catalogo", { token, metodo: "POST", cuerpo: { prefix: `productos/${borrador.id}` } })
		expect(JSON.stringify(datos)).not.toContain(".webp")
	}
	await pedir("/storage/v1/object/catalogo", { token: duenia.token, metodo: "DELETE", cuerpo: { prefixes: [ruta] } })
})

test("un banner no acepta enlaces peligrosos", async () => {
	for (let enlace of ["javascript:alert(1)", "//malo.example", "/\\malo.example", "http://malo.example", "data:text/html,x"]) {
		let { status } = await pedir("/rest/v1/banners?lugar=eq.principal", { token: duenia.token, metodo: "PATCH", cuerpo: { enlace } })
		expect(status, enlace).toBe(400)
	}
})

test("un producto se guarda entero o no se guarda", async () => {
	let malos = {
		un_color_por_parte: { combinaciones: [{ ...publicado.combinaciones[0], colores: ["#e8622c", "#f3ead6"] }] },
		faltan_partes: { partes: [], combinaciones: [] },
		faltan_combinaciones: { combinaciones: [] },
		// Se escribe adentro de un estilo: tiene que ser un color y nada más.
		combinaciones_colores_validos: { combinaciones: [{ ...publicado.combinaciones[0], colores: ["red;background:url(//malo.example)"] }] },
		productos_precio_anterior_mayor: { precio: 20000, precio_anterior: 20000 },
		fotos_archivo_valido: { fotos: [{ ...publicado.fotos[0], archivo: "https://malo.example/x.webp" }] },
		fotos_tamanio_valido: { fotos: [{ ...publicado.fotos[0], ancho: 0 }] },
		partes_modelo_valido: { partes: [{ ...publicado.partes[0], modelo: "https://malo.example/x.glb" }] }
	}
	for (let [motivo, cambio] of Object.entries(malos)) {
		let { status, datos } = await guardar({ ...publicado, nombre: "A medias", ...cambio }, duenia.token)
		expect(status, motivo).toBe(400)
		expect(datos.message).toContain(motivo)
	}
	let { datos: [fila] } = await pedir(`/rest/v1/productos?id=eq.${publicado.id}&select=nombre,partes(nombre),combinaciones(nombre),fotos(ancho)`, { token: duenia.token })
	expect(fila).toEqual({ nombre: "Pieza de prueba", partes: [{ nombre: "Cuerpo" }], combinaciones: [{ nombre: "Naranja" }], fotos: [{ ancho: 1200 }] })
})

test("en los colores que hay solo entran colores", async () => {
	let ajustes = "/rest/v1/ajustes?id=is.true"
	let { datos: [antes] } = await pedir(`${ajustes}&select=colores`)
	for (let malo of [["red"], ["#FFFFFF"], ["#ffffff;x"], [null], ["#ffffff,#0056b8"].concat("url(x)")]) {
		let { status, datos } = await pedir(ajustes, { token: duenia.token, metodo: "PATCH", cuerpo: { colores: malo } })
		// Son los de la web de verdad: si algún día entrara uno malo, se vuelve a lo que había antes de avisar.
		if (status !== 400) await pedir(ajustes, { token: duenia.token, metodo: "PATCH", cuerpo: antes })
		expect(status, JSON.stringify(malo)).toBe(400)
		expect(datos.message).toContain("ajustes_colores_validos")
	}
	expect((await pedir(`${ajustes}&select=colores`)).datos).toEqual([antes])
})

test("en la portada solo entra lo que arma el panel", async () => {
	let portada = "/rest/v1/portada?id=is.true"
	let { datos: [antes] } = await pedir(`${portada}&select=carpeta,firma,piezas`)
	for (let malo of [{ carpeta: "../productos" }, { firma: "x" }, { piezas: {} }, { piezas: Array(7).fill({}) }, { piezas: ["x".repeat(200_001)] }]) {
		let { status } = await pedir(portada, { token: duenia.token, metodo: "PATCH", cuerpo: malo })
		if (status !== 400) await pedir(portada, { token: duenia.token, metodo: "PATCH", cuerpo: antes })
		expect(status, JSON.stringify(malo).slice(0, 60)).toBe(400)
	}
	expect((await pedir(`${portada}&select=carpeta,firma,piezas`)).datos).toEqual([antes])
})

test("la dirección se puede cambiar hasta publicar, y después queda fija", async () => {
	let pieza = armarProducto()
	let otra = `otra-${pieza.id}`
	expect((await guardar(pieza, duenia.token)).datos).toBe(pieza.slug)
	expect((await guardar({ ...pieza, slug: otra, publicado: true }, duenia.token)).datos).toBe(otra)
	expect((await guardar({ ...pieza, publicado: false }, duenia.token)).datos).toBe(otra)

	let repetida = armarProducto({ slug: otra })
	expect((await guardar(repetida, duenia.token)).datos).toBe(`${otra}-2`)
	await pedir(`/rest/v1/productos?id=in.(${pieza.id},${repetida.id})`, { token: duenia.token, metodo: "DELETE" })
})

test("sin rol admin, el catálogo del panel no existe", async ({ page }) => {
	let respuesta = await page.goto("/admin/catalogo")
	expect(respuesta!.status()).toBe(404)
	expect(await page.content()).not.toContain(borrador.id)

	// Escrita de otra forma puede esquivar el proxy, pero no la lectura de datos.
	await page.goto("/admin/%63atalogo")
	await asentar(page)
	expect(await page.content()).not.toContain(borrador.id)

	await page.goto("/admin")
	await expect(page.getByText("−$851.900").first()).toBeVisible()
	await expect(page.getByRole("link", { name: "Catálogo" })).toHaveCount(0)
})

test("sin sesión, el catálogo del panel manda al login", async ({ request, baseURL }) => {
	let respuesta = await request.get(`${baseURL}/admin/catalogo`, { maxRedirects: 0, headers: { cookie: "" } })
	expect(respuesta.status()).toBe(307)
	expect(respuesta.headers().location).toContain("/login")
})

test("las acciones del panel no le hacen caso a una cuenta sin rol, ni entrando por otra página", async ({ browser, page, baseURL }) => {
	// Se captura el pedido que manda el panel y se frena antes de que llegue: acá no se reordena nada.
	let admin = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
	let panel = await admin.newPage()
	await entrar(panel, duenia)
	await panel.waitForURL("/admin")
	await panel.goto("/admin/catalogo")
	let capturado = new Promise<{ headers: Record<string, string>, cuerpo: string }>(listo => {
		panel.route("**/admin/catalogo", async ruta => {
			let pedido = ruta.request()
			if (!pedido.headers()["next-action"]) return ruta.continue()
			listo({ headers: pedido.headers(), cuerpo: pedido.postData()! })
			return ruta.abort()
		})
	})
	await panel.getByRole("button", { name: /^Bajar/ }).first().click()
	let { headers, cuerpo } = await capturado

	// Con un producto que no existe: si alguna pasara, tampoco cambia nada.
	let inofensivo = cuerpo.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/, randomUUID())
	expect(inofensivo).not.toBe(cuerpo)
	let mandar = async (ruta: string, contexto: typeof admin) => {
		let cookie = (await contexto.cookies()).map(({ name, value }) => `${name}=${value}`).join("; ")
		let respuesta = await fetch(`${baseURL}${ruta}`, {
			method: "POST",
			headers: { "next-action": headers["next-action"], "content-type": headers["content-type"], accept: "text/x-component", origin: baseURL!, cookie },
			body: inofensivo,
			redirect: "manual"
		})
		return respuesta.status === 200 && (await respuesta.text()).includes('"error":null')
	}

	// Control: a la dueña sí le contesta. Si no, lo de abajo pasaría por la razón equivocada.
	expect(await mandar("/admin/catalogo", admin)).toBe(true)
	for (let ruta of ["/admin/catalogo", "/admin/%63atalogo", "/admin", "/login", "/"]) expect(await mandar(ruta, page.context()), ruta).toBe(false)
	await admin.close()
})

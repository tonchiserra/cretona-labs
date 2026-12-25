// Carga la lámpara, el florero y un borrador como productos de ejemplo, para tener con qué construir y probar
// el catálogo. Se puede correr las veces que quieras: los actualiza. Con "borrar" los saca.
import { readFileSync } from "node:fs"
import { LatheGeometry, Vector2 } from "three"
import { BORDE_DE_PANTALLA, FLORERO, LAMPARA } from "../lib/formas.ts"
import { escribirGlb } from "../lib/tres/glb.ts"
import { borrarCuenta, crearCuenta, pedir as pedirALaNube } from "./nube.mjs"

// Una unidad del dibujo son 0,8 mm: así las dos entran en la impresora.
const ESCALA = 0.8
const PISO = 312
const VUELTAS = 96

// Entra con una cuenta admin descartable, así pasa por los mismos permisos que el panel.
let cuenta = await crearCuenta({ rol: "admin" })

const pedir = async (ruta, metodo, cuerpo, tipo) => {
	let { status, datos } = await pedirALaNube(ruta, { token: cuenta.token, metodo, cuerpo, tipo })
	if (status >= 400) throw new Error(`${metodo} ${ruta}: ${JSON.stringify(datos)}`)
	return datos
}

const aMilimetros = y => (PISO - y) * ESCALA

// Gira el perfil y le marca los pliegues. Queda apoyada en el piso y centrada.
const tornear = (perfil, { pliegues, hondo }) => {
	let base = aMilimetros(perfil[0].y)
	let puntos = perfil.filter((_, i) => i % 3 === 0 || i === perfil.length - 1).map(({ radio, y }) => new Vector2(radio * ESCALA, aMilimetros(y) - base))
	let geometria = new LatheGeometry(puntos, VUELTAS)
	let posicion = geometria.getAttribute("position")
	for (let i = 0; i < posicion.count; i++) {
		let onda = 1 + hondo * Math.cos(pliegues * Math.atan2(posicion.getX(i), posicion.getZ(i)))
		posicion.setXYZ(i, posicion.getX(i) * onda, posicion.getY(i), posicion.getZ(i) * onda)
	}
	geometria.computeVertexNormals()
	return { posiciones: posicion.array, normales: geometria.getAttribute("normal").array, indice: new Uint32Array(geometria.getIndex().array) }
}

const superficie = ({ posiciones: p, indice }) => {
	let total = 0
	for (let i = 0; i < indice.length; i += 3) {
		let [a, b, c] = [indice[i] * 3, indice[i + 1] * 3, indice[i + 2] * 3]
		let u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
		let v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
		total += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
	}
	return Number(total.toFixed(1))
}

const medir = partes => {
	let min = [Infinity, Infinity, Infinity]
	let max = [-Infinity, -Infinity, -Infinity]
	partes.forEach(({ malla, altura }) => malla.posiciones.forEach((valor, i) => {
		let real = i % 3 === 1 ? valor + altura : valor
		min[i % 3] = Math.min(min[i % 3], real)
		max[i % 3] = Math.max(max[i % 3], real)
	}))
	let [ancho_mm, alto_mm, profundo_mm] = max.map((valor, i) => Number((valor - min[i]).toFixed(1)))
	return { ancho_mm, alto_mm, profundo_mm }
}

// Siempre los mismos, así correrlo de nuevo actualiza en vez de duplicar.
const uuid = numero => `aaaaaaaa-0000-4000-8000-${String(numero).padStart(12, "0")}`

const subir = async (ruta, contenido, tipo) => {
	// El catálogo no deja pisar archivos: se borra y se sube de nuevo.
	await pedir("/storage/v1/object/catalogo", "DELETE", { prefixes: [ruta] })
	await pedir(`/storage/v1/object/catalogo/${ruta}`, "POST", contenido, tipo)
	return ruta
}

const cargar = async ({ numero, partes = [], combinaciones = [], ...datos }) => {
	let id = uuid(numero)
	let archivo = (n, extension) => `productos/${id}/${uuid(numero * 100 + n)}.${extension}`

	let filas = []
	for (let [i, { nombre, malla, altura }] of partes.entries()) {
		let modelo = await subir(archivo(i + 1, "glb"), escribirGlb(malla), "model/gltf-binary")
		filas.push({ nombre, modelo, altura_mm: altura, superficie_mm2: superficie(malla) })
	}
	// Las fotos salen de lib/tres/producto.ts, igual que las que saca el panel.
	let fotos = []
	for (let i of combinaciones.keys()) fotos.push(await subir(archivo(90 + i, "webp"), readFileSync(`scripts/ejemplos/${datos.slug}-${i}.webp`), "image/webp"))

	await pedir("/rest/v1/rpc/guardar_producto", "POST", {
		datos: {
			id,
			...datos,
			...(partes.length > 0 && medir(partes)),
			partes: filas,
			combinaciones: combinaciones.map(([nombre, ...colores], i) => ({ nombre, colores, foto: fotos[i] }))
		}
	})
	console.log(`${datos.nombre}: ${datos.publicado ? "publicado" : "borrador"}`)
}

const EJEMPLOS = [1, 2, 3]

const borrar = async () => {
	for (let numero of EJEMPLOS) {
		let id = uuid(numero)
		let archivos = await pedir("/storage/v1/object/list/catalogo", "POST", { prefix: `productos/${id}` })
		if (archivos.length > 0) await pedir("/storage/v1/object/catalogo", "DELETE", { prefixes: archivos.map(({ name }) => `productos/${id}/${name}`) })
		await pedir(`/rest/v1/productos?id=eq.${id}`, "DELETE")
	}
	console.log("Ejemplos borrados")
}

const cargarTodo = async () => {
	// Un número que no existe: sin WhatsApp no se puede publicar.
	let [ajustes] = await pedir("/rest/v1/ajustes?select=whatsapp", "GET")
	if (!ajustes.whatsapp) await pedir("/rest/v1/ajustes?id=is.true", "PATCH", { whatsapp: "5490000000000" })

	let pie = tornear(LAMPARA.perfil.filter(({ y }) => y >= BORDE_DE_PANTALLA), { pliegues: 0, hondo: 0 })
	let pantalla = tornear(LAMPARA.perfil.filter(({ y }) => y <= BORDE_DE_PANTALLA), { pliegues: 32, hondo: 0.012 })
	let florero = tornear(FLORERO.perfil, { pliegues: 16, hondo: 0.022 })

	await cargar({
		numero: 1,
		slug: "lampara-hongo",
		nombre: "Lámpara Hongo",
		frase: "Prendida, te cambia el living.",
		precio: null,
		publicado: true,
		partes: [
			{ nombre: "Pie", malla: pie, altura: 0 },
			{ nombre: "Pantalla", malla: pantalla, altura: aMilimetros(BORDE_DE_PANTALLA) }
		],
		combinaciones: [
			["Coral con pie hueso", "hueso", "coral"],
			["Petróleo con pie coral", "coral", "petroleo"],
			["Berenjena con pie hueso", "hueso", "berenjena"]
		]
	})

	await cargar({
		numero: 2,
		slug: "florero-onda",
		nombre: "Florero Onda",
		frase: "Con flores queda bárbaro. Sin flores, también.",
		precio: null,
		publicado: true,
		partes: [{ nombre: "Florero", malla: florero, altura: 0 }],
		combinaciones: [["Petróleo", "petroleo"], ["Coral", "coral"], ["Hueso", "hueso"]]
	})

	await cargar({
		numero: 3,
		slug: "organizador-panal",
		nombre: "Organizador Panal",
		frase: "Para lápices, llaves y tornillos sin dueño.",
		precio: null,
		publicado: false
	})
}

try {
	await (process.argv[2] === "borrar" ? borrar() : cargarTodo())
} finally {
	await borrarCuenta(cuenta)
}

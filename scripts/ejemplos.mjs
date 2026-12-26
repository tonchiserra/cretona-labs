// Carga siete productos de ejemplo, para tener con qué mostrar y probar el catálogo hasta que estén los de verdad.
// Se puede correr las veces que quieras: los actualiza. Con "borrar" los saca.
import { readFileSync } from "node:fs"
import { escribirGlb } from "../lib/tres/glb.ts"
import { borrarCuenta, crearCuenta, pedir as pedirALaNube } from "./nube.mjs"
import { armarPieza } from "./piezas.mjs"

// Entra con una cuenta admin descartable, así pasa por los mismos permisos que el panel.
let cuenta = await crearCuenta({ rol: "admin" })

const pedir = async (ruta, metodo, cuerpo, tipo) => {
	let { status, datos } = await pedirALaNube(ruta, { token: cuenta.token, metodo, cuerpo, tipo })
	if (status >= 400) throw new Error(`${metodo} ${ruta}: ${JSON.stringify(datos)}`)
	return datos
}

const enMalla = geometria => ({
	posiciones: new Float32Array(geometria.getAttribute("position").array),
	normales: new Float32Array(geometria.getAttribute("normal").array),
	indice: new Uint32Array(geometria.getIndex().array)
})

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

const FOTOS = 40

const cargar = async ({ numero, partes = [], combinaciones = [], ...datos }) => {
	let id = uuid(numero)
	let archivo = (n, extension) => `productos/${id}/${uuid(numero * 100 + n)}.${extension}`

	let filas = []
	for (let [i, { nombre, malla, altura }] of partes.entries()) {
		let modelo = await subir(archivo(i + 1, "glb"), escribirGlb(malla), "model/gltf-binary")
		filas.push({ nombre, modelo, altura_mm: altura, superficie_mm2: superficie(malla) })
	}
	// Con el mismo encuadre que las que saca el panel, así coinciden con el 3D.
	// Si las cambiás, corré el número de abajo: con el mismo nombre, los navegadores siguen mostrando las viejas.
	let fotos = []
	for (let i of combinaciones.keys()) fotos.push(await subir(archivo(FOTOS + i, "webp"), readFileSync(`scripts/ejemplos/${datos.slug}-${i}.webp`), "image/webp"))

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

// Los dos colores que hay. Las combinaciones van de abajo para arriba, como las partes.
const [BLANCO, AZUL] = ["#ffffff", "#0056b8"]

const PRODUCTOS = [
	{
		numero: 1, pieza: "hongo", slug: "lampara-hongo", nombre: "Lámpara Hongo", frase: "De día es un hongo. De noche es la luz del living.",
		combinaciones: [["Blanco con pie azul cobalto", AZUL, BLANCO], ["Azul cobalto con pie blanco", BLANCO, AZUL], ["Blanco", BLANCO, BLANCO], ["Azul cobalto", AZUL, AZUL]]
	},
	{
		numero: 2, pieza: "onda", slug: "florero-onda", nombre: "Florero Onda", frase: "Se banca estar sin flores.",
		combinaciones: [["Azul cobalto", AZUL], ["Blanco", BLANCO]]
	},
	{
		// Con menos detalle se perderían los pliegues.
		numero: 3, pieza: "pliegue", detalle: 0.5, slug: "lampara-pliegue", nombre: "Lámpara Pliegue", frase: "La de la abuela, pero en tu mesita de luz.",
		combinaciones: [["Azul cobalto con pie blanco", BLANCO, AZUL], ["Blanco con pie azul cobalto", AZUL, BLANCO], ["Blanco", BLANCO, BLANCO], ["Azul cobalto", AZUL, AZUL]]
	},
	{
		numero: 4, pieza: "torsion", slug: "florero-torsion", nombre: "Florero Torsión", frase: "Media vuelta y quedó así.",
		combinaciones: [["Blanco", BLANCO], ["Azul cobalto", AZUL]]
	},
	{
		numero: 5, pieza: "bolas", slug: "florero-bolas", nombre: "Florero Bolas", frase: "Con una sola flor ya está.",
		combinaciones: [["Azul cobalto con cuello blanco", AZUL, BLANCO], ["Blanco con cuello azul cobalto", BLANCO, AZUL], ["Blanco", BLANCO, BLANCO], ["Azul cobalto", AZUL, AZUL]]
	},
	{
		numero: 6, pieza: "gajo", slug: "bowl-gajo", nombre: "Bowl Gajo", frase: "Para las llaves, las monedas y todo lo que no tiene lugar.",
		combinaciones: [["Azul cobalto", AZUL], ["Blanco", BLANCO]]
	},
	{
		numero: 7, pieza: "canal", detalle: 0.75, slug: "maceta-canal", nombre: "Maceta Canal", frase: "Con plato, para no mojar el mueble.",
		combinaciones: [["Blanco con plato azul cobalto", AZUL, BLANCO], ["Azul cobalto con plato blanco", BLANCO, AZUL], ["Blanco", BLANCO, BLANCO], ["Azul cobalto", AZUL, AZUL]]
	}
]

const BANNERS = [
	{
		lugar: "principal", titulo: "Sacale lo beige a tu casa", acento: "",
		texto: "Lámparas, floreros y un soporte para la tablet, hechos a pedido.",
		boton: "Ver los productos", enlace: "/#productos"
	},
	{
		lugar: "secundario", titulo: "Los 70 tenían razón", acento: "",
		texto: "Una lámpara podía ser naranja y tener forma de hongo, y nadie pedía explicaciones. De ahí salen nuestras piezas. Las hacemos de a una y vos elegís los colores.",
		boton: "", enlace: ""
	}
]

const EJEMPLOS = [1, 2, 3, 4, 5, 6, 7]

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

	for (let { pieza, detalle = 0.6, ...datos } of PRODUCTOS) {
		let partes = armarPieza(pieza, detalle).map(({ nombre, geometria, altura }) => ({ nombre, altura, malla: enMalla(geometria) }))
		await cargar({ precio: null, publicado: true, partes, ...datos })
	}
	for (let banner of BANNERS) await pedir(`/rest/v1/banners?lugar=eq.${banner.lugar}`, "PATCH", banner)
}

try {
	await (process.argv[2] === "borrar" ? borrar() : cargarTodo())
} finally {
	await borrarCuenta(cuenta)
}

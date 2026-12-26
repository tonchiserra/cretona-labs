import assert from "node:assert/strict"
import { test } from "node:test"
import {
	explicarError,
	leerAjustes,
	leerBanner,
	leerInstagram,
	leerProducto,
	leerWhatsapp,
	mostrarWhatsapp,
	NO_SE_GUARDO,
	revisarBanner,
	revisarProducto,
	type ProductoParaGuardar
} from "./panel.ts"

const ID = "0b8f3c1e-1111-4222-8333-444455556666"
const OTRO = "9b8f3c1e-1111-4222-8333-444455556666"
const ARCHIVO = "7a7a7a7a-1111-4222-8333-444455556666"

const PRODUCTO: ProductoParaGuardar = {
	id: ID,
	nombre: "Lámpara",
	frase: "",
	precio: 12500.5,
	precioAnterior: null,
	publicado: true,
	textos: { cerca: "", partes: "", medidas: "", colores: "" },
	medidas: { ancho: 10, alto: 20, profundo: 10 },
	partes: [{ nombre: "Pie", modelo: `productos/${ID}/${ARCHIVO}.glb`, giro: [0, 3, 1], altura: 0, superficie: 900 }],
	combinaciones: [{ nombre: "Naranja", colores: ["#e8622c"], foto: `productos/${ID}/${ARCHIVO}.webp` }],
	fotos: [{ archivo: `productos/${ID}/${ARCHIVO}.webp`, ancho: 2400, alto: 1800 }]
}

const con = (cambios: object) => ({ ...structuredClone(PRODUCTO), ...cambios })
const conParte = (cambios: object) => con({ partes: [{ ...PRODUCTO.partes[0], ...cambios }] })
const conFoto = (cambios: object) => con({ fotos: [{ ...PRODUCTO.fotos[0], ...cambios }] })
const conCombinacion = (cambios: object) => con({ combinaciones: [{ ...PRODUCTO.combinaciones[0], ...cambios }] })

test("un producto bien armado pasa entero", () => {
	assert.deepEqual(leerProducto(PRODUCTO), PRODUCTO)
	assert.equal(revisarProducto(PRODUCTO), null)
	assert.equal(leerProducto(con({ nombre: "  Lámpara " }))?.nombre, "Lámpara")
})

test("lo que no tiene forma de producto se rechaza", () => {
	let malos = [
		null, "hola", [], {},
		con({ id: "../otro" }),
		con({ nombre: 3 }),
		con({ precio: "12" }),
		con({ precio: Infinity }),
		con({ precioAnterior: "30000" }),
		con({ precioAnterior: undefined }),
		con({ publicado: "true" }),
		con({ textos: { cerca: "" } }),
		con({ medidas: null }),
		con({ medidas: { ancho: 0, alto: 1, profundo: 1 } }),
		con({ partes: Array(11).fill(PRODUCTO.partes[0]) }),
		conParte({ modelo: `productos/${OTRO}/${ARCHIVO}.glb` }),
		conParte({ modelo: `productos/${ID}/../${OTRO}/${ARCHIVO}.glb` }),
		conParte({ modelo: `productos/${ID}/${ARCHIVO}.webp` }),
		conParte({ giro: [0, 4, 0] }),
		conParte({ giro: [0, 0] }),
		conParte({ superficie: -1 }),
		conCombinacion({ foto: "https://otro.sitio/foto.webp" }),
		conCombinacion({ colores: ["coral"] }),
		con({ fotos: undefined }),
		con({ fotos: Array(21).fill(PRODUCTO.fotos[0]) }),
		conFoto({ archivo: `productos/${OTRO}/${ARCHIVO}.webp` }),
		conFoto({ archivo: `productos/${ID}/${ARCHIVO}.glb` }),
		conFoto({ ancho: 0 }),
		conFoto({ alto: 10.5 })
	]
	malos.forEach(malo => assert.equal(leerProducto(malo), null, JSON.stringify(malo)))
})

test("cada problema lleva al campo que hay que arreglar", () => {
	let campo = (cambios: object) => revisarProducto(con(cambios))?.campo
	assert.equal(campo({ nombre: "" }), "nombre")
	assert.equal(campo({ frase: "a".repeat(121) }), "frase")
	assert.equal(campo({ precio: 0 }), "precio")
	assert.equal(campo({ precio: null }), undefined)
	assert.equal(campo({ precioAnterior: 30000 }), undefined)
	assert.equal(campo({ precioAnterior: 12500.5 }), "precioAnterior")
	assert.equal(campo({ precioAnterior: NaN }), "precioAnterior")
	assert.equal(campo({ precio: null, precioAnterior: 30000 }), "precioAnterior")
	assert.equal(campo({ textos: { ...PRODUCTO.textos, medidas: "a".repeat(281) } }), "texto-medidas")
	assert.equal(campo({ partes: [], combinaciones: [] }), "partes")
	assert.equal(campo({ partes: [], combinaciones: [], publicado: false }), undefined)
	assert.equal(campo({ combinaciones: [] }), "combinaciones")
	assert.equal(revisarProducto(conParte({ altura: -1 }))?.campo, "altura-0")
	assert.equal(revisarProducto(conCombinacion({ colores: ["#e8622c", "#e8622c"] }))?.campo, "combinacion-0")
})

test("el WhatsApp se entiende como lo escriba cada uno", () => {
	let iguales = ["3476 123456", "03476 15 123456", "3476 15-12-3456", "+54 9 3476 12-3456", "54 3476 123456", "5493476123456", "0054 9 3476 123456", "9 3476 123456"]
	iguales.forEach(escrito => assert.equal(leerWhatsapp(escrito), "5493476123456", escrito))
	assert.equal(leerWhatsapp("011 15 5555-4444"), "5491155554444")
	assert.equal(leerWhatsapp("(0341) 15 555 4444"), "5493415554444")
	assert.equal(leerWhatsapp("+598 99 123 456"), "59899123456")
	assert.equal(leerWhatsapp(""), "")
	assert.equal(leerWhatsapp("123456"), null)
	assert.equal(leerWhatsapp("no tengo"), null)
	assert.equal(leerWhatsapp("3476 123456 789 000"), null)
	assert.equal(mostrarWhatsapp("5491155554444"), "+54 9 1155554444")
	assert.equal(mostrarWhatsapp("59899123456"), "+59899123456")
	assert.equal(mostrarWhatsapp(""), "")
})

test("el Instagram se entiende con arroba o como link", () => {
	assert.equal(leerInstagram("@cretona.labs"), "cretona.labs")
	assert.equal(leerInstagram("https://www.instagram.com/cretonalabs/?hl=es"), "cretonalabs")
	assert.equal(leerInstagram(""), "")
	assert.equal(leerInstagram("cretona labs"), null)
})

test("los colores que hay salen de la lista, sin repetir y en su orden", () => {
	let leer = (colores: unknown) => leerAjustes({ whatsapp: "", instagram: "", demora: "", colores })
	assert.deepEqual(leer(["#0056b8", "#ffffff", "#0056b8"]).ajustes?.colores, ["#ffffff", "#0056b8"])
	assert.deepEqual(leer([]).ajustes?.colores, [])
	for (let malo of [undefined, "#ffffff", ["#123456"], ["red"], [null]]) assert.equal(leer(malo).problema?.campo, "colores", JSON.stringify(malo))
})

test("un banner solo enlaza a esta web o a https", () => {
	let banner = { lugar: "principal", titulo: "Hola", acento: "", texto: "", boton: "Ver", enlace: "/#productos", imagen: "", imagenAlt: "" }
	let campo = (cambios: object) => revisarBanner(leerBanner({ ...banner, ...cambios })!)?.campo
	assert.equal(campo({}), undefined)
	assert.equal(campo({ enlace: "https://instagram.com/x" }), undefined)
	assert.equal(campo({ boton: "", enlace: "" }), undefined)
	for (let enlace of ["javascript:alert(1)", "//otro.sitio", "/\\otro.sitio", "http://x.com", "www.x.com", "/con espacio"]) assert.equal(campo({ enlace }), "enlace", enlace)
	assert.equal(campo({ enlace: "" }), "enlace")
	assert.equal(campo({ boton: "" }), "boton")
	assert.equal(campo({ titulo: " " }), "titulo")
	assert.equal(leerBanner({ ...banner, lugar: "otro" }), null)
	assert.equal(leerBanner({ ...banner, imagen: `productos/${ID}/${ARCHIVO}.webp` }), null)
	// Sin imagen, la descripción no tiene sentido.
	assert.equal(leerBanner({ ...banner, imagenAlt: "Una lámpara" })?.imagenAlt, "")
})

test("los errores de la base se explican", () => {
	assert.match(explicarError({ message: "falta_whatsapp" }), /Ajustes/)
	assert.match(explicarError({ message: 'new row for relation "productos" violates check constraint "productos_precio_positivo"' }), /mayor a cero/)
	assert.match(explicarError({ message: 'duplicate key value violates unique constraint "productos_slug_key"' }), /otro producto/)
	assert.equal(explicarError({ message: "algo raro" }), NO_SE_GUARDO)
})

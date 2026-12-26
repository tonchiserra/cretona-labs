import assert from "node:assert/strict"
import { test } from "node:test"
import { coloresIniciales, decirColores, esColor, FILAMENTOS, nombreDeColor } from "./colores.ts"
import { slugDe } from "./slug.ts"
import { linkDeWhatsapp, mensajeDePedido } from "./whatsapp.ts"

test("un color es #rrggbb en minúscula y nada más", () => {
	assert.ok(FILAMENTOS.every(({ color }) => esColor(color)))
	for (let malo of ["#E8622C", "#e86", "e8622c", "#e8622c;", "coral", "", null, 7]) assert.ok(!esColor(malo), String(malo))
})

test("cada filamento tiene un nombre y un color propios", () => {
	assert.equal(new Set(FILAMENTOS.map(({ nombre }) => nombre)).size, FILAMENTOS.length)
	assert.equal(new Set(FILAMENTOS.map(({ color }) => color)).size, FILAMENTOS.length)
})

test("un color a medida se llama como el más parecido", () => {
	assert.ok(FILAMENTOS.every(({ nombre, color }) => nombreDeColor(color) === nombre))
	assert.equal(nombreDeColor("#ea6530"), "Naranja")
	assert.equal(nombreDeColor("#000000"), "Negro")
})

test("los colores se dicen arrancando por la parte más grande", () => {
	let pie = { nombre: "Pie", superficie: 10 }
	let pantalla = { nombre: "Pantalla", superficie: 90 }
	assert.equal(decirColores([pantalla], ["#0056b8"]), "Azul cobalto")
	assert.equal(decirColores([pie, pantalla], ["#0056b8", "#ffffff"]), "Blanco con pie en azul cobalto")
	assert.equal(decirColores([pie, pantalla], ["#ffffff", "#ffffff"]), "Blanco")
	assert.equal(decirColores([pie, pantalla, { nombre: "Tapa", superficie: 5 }], ["#ffffff", "#ff6a13", "#0056b8"]), "Naranja con pie en blanco y tapa en azul cobalto")
	assert.equal(decirColores([], []), "")
})

test("la página abre con los colores elegidos, y con otro si alguno está agotado", () => {
	assert.deepEqual(coloresIniciales(["#ff6a13", "#ffffff"], ["#ffffff", "#ff6a13"]), ["#ff6a13", "#ffffff"])
	assert.deepEqual(coloresIniciales(["#ff6a13", "#0056b8"], ["#ffffff", "#0056b8"]), ["#ffffff", "#0056b8"])
	assert.deepEqual(coloresIniciales(["#ff6a13"], []), ["#ff6a13"])
})

test("la dirección sale del nombre", () => {
	assert.equal(slugDe("Lámpara Hongo"), "lampara-hongo")
	assert.equal(slugDe("  ¡Ñandú 2.0!  "), "nandu-2-0")
	assert.equal(slugDe("???"), "pieza")
	assert.match(slugDe("a ".repeat(80)), /^[a-z0-9]+(-[a-z0-9]+)*$/)
})

test("el mensaje de WhatsApp lleva la pieza, sus colores y el link", () => {
	let mensaje = mensajeDePedido({ nombre: "Lámpara Hongo", colores: "Blanco con pie en azul cobalto", url: "https://x.test/productos/lampara-hongo" })
	assert.equal(mensaje, "¡Hola! Quiero pedir esta pieza: Lámpara Hongo, en blanco con pie en azul cobalto.\nhttps://x.test/productos/lampara-hongo")
	assert.equal(mensajeDePedido({ nombre: "Bowl Gajo", sinPrecio: true, url: "https://x.test" }), "¡Hola! Quiero pedir esta pieza: Bowl Gajo. ¿Me pasás el precio?\nhttps://x.test")
	let link = new URL(linkDeWhatsapp("5493460000000", mensaje)!)
	assert.equal(link.pathname, "/5493460000000")
	assert.equal(link.searchParams.get("text"), mensaje)
	assert.equal(linkDeWhatsapp("", mensaje), null)
})

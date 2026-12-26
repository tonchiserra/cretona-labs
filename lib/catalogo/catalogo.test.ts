import assert from "node:assert/strict"
import { test } from "node:test"
import { coloresIniciales, esColor, FILAMENTOS, laMasParecida, lasQueHay, muestra, nombreDeColor, nombreSugerido, type Color } from "./colores.ts"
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

test("el nombre sugerido arranca por la parte más grande", () => {
	let pie = { nombre: "Pie", superficie: 10 }
	let pantalla = { nombre: "Pantalla", superficie: 90 }
	assert.equal(nombreSugerido([pantalla], ["#0056b8"]), "Azul cobalto")
	assert.equal(nombreSugerido([pie, pantalla], ["#0056b8", "#ffffff"]), "Blanco con pie azul cobalto")
	assert.equal(nombreSugerido([pie, pantalla], ["#ffffff", "#ffffff"]), "Blanco")
	assert.equal(nombreSugerido([pie, pantalla, { nombre: "Tapa", superficie: 5 }], ["#ffffff", "#ff6a13", "#0056b8"]), "Naranja con pie blanco y tapa azul cobalto")
	assert.equal(nombreSugerido([], []), "")
})

test("lo agotado no se ofrece, y el producto no se queda sin foto ni sin color", () => {
	let blanca = { colores: ["#ffffff", "#ffffff"] as Color[] }
	let mezclada = { colores: ["#0056b8", "#ffffff"] as Color[] }
	let agotada = { colores: ["#ff6a13", "#ffffff"] as Color[] }
	let hay: Color[] = ["#ffffff", "#0056b8"]
	assert.deepEqual(lasQueHay([agotada, mezclada, blanca], hay), [mezclada, blanca])
	assert.deepEqual(lasQueHay([agotada, blanca], []), [agotada])
	assert.deepEqual(coloresIniciales(2, [agotada, mezclada], hay), mezclada.colores)
	assert.deepEqual(coloresIniciales(2, [agotada], hay), ["#ffffff", "#ffffff"])
	assert.deepEqual(coloresIniciales(2, [agotada], []), agotada.colores)
	assert.deepEqual(coloresIniciales(1, [], ["#0056b8"]), ["#0056b8"])
	assert.equal(laMasParecida([blanca, mezclada], ["#0056b8", "#ffffff"]), mezclada)
	assert.equal(laMasParecida([mezclada, agotada], ["#000000", "#000000"]), mezclada)
	assert.equal(laMasParecida([], hay), undefined)
})

test("la bolita reparte los colores de abajo para arriba", () => {
	assert.equal(muestra(["#7a2a20", "#f3ead6"]), "linear-gradient(to top, #7a2a20 0% 50%, #f3ead6 50% 100%)")
})

test("la dirección sale del nombre", () => {
	assert.equal(slugDe("Lámpara Hongo"), "lampara-hongo")
	assert.equal(slugDe("  ¡Ñandú 2.0!  "), "nandu-2-0")
	assert.equal(slugDe("???"), "pieza")
	assert.match(slugDe("a ".repeat(80)), /^[a-z0-9]+(-[a-z0-9]+)*$/)
})

test("el mensaje de WhatsApp lleva la pieza, la combinación y el link", () => {
	let mensaje = mensajeDePedido({ nombre: "Lámpara Hongo", combinacion: "Crema con pie bordó", url: "https://x.test/productos/lampara-hongo" })
	assert.equal(mensaje, "¡Hola! Quiero pedir esta pieza: Lámpara Hongo, en crema con pie bordó.\nhttps://x.test/productos/lampara-hongo")
	assert.equal(mensajeDePedido({ nombre: "Bowl Gajo", sinPrecio: true, url: "https://x.test" }), "¡Hola! Quiero pedir esta pieza: Bowl Gajo. ¿Me pasás el precio?\nhttps://x.test")
	let link = new URL(linkDeWhatsapp("5493460000000", mensaje)!)
	assert.equal(link.pathname, "/5493460000000")
	assert.equal(link.searchParams.get("text"), mensaje)
	assert.equal(linkDeWhatsapp("", mensaje), null)
})

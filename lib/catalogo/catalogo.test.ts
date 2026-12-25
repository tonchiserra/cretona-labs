import assert from "node:assert/strict"
import { test } from "node:test"
import { esColor, FILAMENTOS, muestra, nombreDeColor } from "./colores.ts"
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

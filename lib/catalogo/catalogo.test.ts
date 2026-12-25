import assert from "node:assert/strict"
import { test } from "node:test"
import { chocan, COLORES, type Color } from "./colores.ts"
import { fondosDeEscenas, fondosPara } from "./fondos.ts"
import { slugDe } from "./slug.ts"
import { linkDeWhatsapp, mensajeDePedido } from "./whatsapp.ts"

// Todas las piezas posibles de una a tres partes, con cualquiera de ellas como la más grande.
const PIEZAS = [1, 2, 3].flatMap(cuantas => {
	let mezclas = Array.from({ length: cuantas }).reduce<Color[][]>(previas => previas.flatMap(previa => COLORES.map(color => [...previa, color])), [[]])
	return mezclas
		.filter(colores => !colores.some(a => colores.some(b => chocan(a, b))))
		.flatMap(colores => colores.map((_, grande) => ({ colores, superficies: colores.map((_, i) => i === grande ? 10 : 1), principal: colores[grande] })))
})

test("ningún fondo tapa la parte más grande ni choca con la pieza", () => {
	for (let { principal, ...pieza } of PIEZAS) {
		let fondos = fondosPara(pieza)
		assert.ok(fondos.length >= 2, pieza.colores.join())
		assert.ok(!fondos.includes(principal))
		assert.ok(fondos.every(fondo => !pieza.colores.some(color => chocan(color, fondo))))
	}
})

test("dos escenas seguidas nunca repiten fondo ni juntan petróleo con berenjena", () => {
	for (let { principal, ...pieza } of PIEZAS) {
		for (let cuantas of [6, 7]) {
			let fondos = fondosDeEscenas(pieza, cuantas, [0, cuantas - 2])
			assert.equal(fondos.length, cuantas)
			assert.ok(!fondos.includes(principal))
			for (let i = 1; i < cuantas; i++) {
				assert.notEqual(fondos[i], fondos[i - 1], `${pieza.colores}: ${fondos}`)
				assert.ok(!chocan(fondos[i], fondos[i - 1]), `${pieza.colores}: ${fondos}`)
			}
		}
	}
})

test("la portada usa un fondo que contrasta con todas las partes, si lo hay", () => {
	for (let { colores, superficies } of PIEZAS) {
		let fondos = fondosPara({ colores, superficies })
		if (fondos.some(fondo => !colores.includes(fondo))) assert.ok(!colores.includes(fondosDeEscenas({ colores, superficies }, 7)[0]))
	}
})

test("la dirección sale del nombre", () => {
	assert.equal(slugDe("Lámpara Hongo"), "lampara-hongo")
	assert.equal(slugDe("  ¡Ñandú 2.0!  "), "nandu-2-0")
	assert.equal(slugDe("???"), "pieza")
	assert.match(slugDe("a ".repeat(80)), /^[a-z0-9]+(-[a-z0-9]+)*$/)
})

test("el mensaje de WhatsApp lleva la pieza, la combinación y el link", () => {
	let mensaje = mensajeDePedido({ nombre: "Lámpara Hongo", combinacion: "Coral con pie hueso", url: "https://x.test/productos/lampara-hongo" })
	assert.equal(mensaje, "¡Hola! Quiero pedir Lámpara Hongo en coral con pie hueso.\nhttps://x.test/productos/lampara-hongo")
	let link = new URL(linkDeWhatsapp("5493460000000", mensaje)!)
	assert.equal(link.pathname, "/5493460000000")
	assert.equal(link.searchParams.get("text"), mensaje)
	assert.equal(linkDeWhatsapp("", mensaje), null)
})

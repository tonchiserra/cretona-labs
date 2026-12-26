import assert from "node:assert/strict"
import { test } from "node:test"
import { armarGuion, estadoEn, momentoEn, POSE, type Estado, type Pantalla, type Tramo } from "./guion.ts"

const ANCHA: Pantalla = { ancho: 1440, alto: 900, lienzo: 900, angosta: false }
const ANGOSTA: Pantalla = { ancho: 390, alto: 664, lienzo: 745, angosta: true }

const LAMPARA = armarGuion({ partes: 2, conMedidas: true, conColores: true })
const FLORERO = armarGuion({ partes: 1, conMedidas: true, conColores: true })
const SOPORTE = armarGuion({ partes: 1, enUso: true, conMedidas: true, conColores: true })

// Cada escena ocupa una pantalla más lo que dura, como en la página.
const tramosDe = (guion: typeof LAMPARA, alto: number): Tramo[] => {
	let desde = 0
	return guion.map(({ dura }) => {
		let tramo = { desde, hasta: desde + dura * alto }
		desde = tramo.hasta + alto
		return tramo
	})
}

const recorrer = (guion: typeof LAMPARA, pantalla: Pantalla, paso: number): Estado[] => {
	let tramos = tramosDe(guion, pantalla.alto)
	let largo = tramos.at(-1)!.hasta
	return Array.from({ length: Math.ceil(largo / paso) + 1 }, (_, i) => estadoEn(guion, momentoEn(i * paso, tramos), pantalla))
}

test("las escenas van en orden y las partes solo si hay más de una", () => {
	assert.deepEqual(LAMPARA.map(({ id }) => id), ["portada", "cerca", "partes", "medidas", "colores", "cierre"])
	assert.deepEqual(FLORERO.map(({ id }) => id), ["portada", "cerca", "medidas", "colores", "cierre"])
	assert.deepEqual(SOPORTE.map(({ id }) => id), ["portada", "cerca", "uso", "medidas", "colores", "cierre"])
	assert.deepEqual(armarGuion({ partes: 0, enUso: true, conMedidas: false, conColores: false }).map(({ id }) => id), ["portada", "cierre"])
})

test("en pantalla ancha la pieza alterna de lado", () => {
	for (let guion of [LAMPARA, FLORERO, SOPORTE]) {
		guion.forEach(({ lado, ancha }, i) => {
			assert.equal(lado, i % 2 === 0 ? "derecha" : "izquierda")
			assert.equal(ancha.x > 0.5, lado === "derecha")
		})
	}
})

test("del scroll sale en qué escena estás y cuánto entró la próxima", () => {
	let tramos = [{ desde: 0, hasta: 0 }, { desde: 900, hasta: 2700 }, { desde: 3600, hasta: 3600 }]
	assert.deepEqual(momentoEn(0, tramos), { escena: 0, avance: 0, salida: 0 })
	assert.deepEqual(momentoEn(450, tramos), { escena: 0, avance: 0, salida: 0.5 })
	assert.deepEqual(momentoEn(1800, tramos), { escena: 1, avance: 0.5, salida: 0 })
	assert.deepEqual(momentoEn(3150, tramos), { escena: 1, avance: 1, salida: 0.5 })
	// Rebote de iOS arriba de todo, y lo que hay después de la última escena.
	assert.deepEqual(momentoEn(-80, tramos), { escena: 0, avance: 0, salida: 0 })
	assert.deepEqual(momentoEn(9000, tramos), { escena: 2, avance: 0, salida: 0 })
})

test("arranca en la pose de la foto, para que el reemplazo no se note", () => {
	for (let pantalla of [ANCHA, ANGOSTA]) {
		let estado = estadoEn(LAMPARA, { escena: 0, avance: 0, salida: 0 }, pantalla)
		let { x, y, escala } = estado
		assert.deepEqual(estado, { ...POSE, x, y, escala })
		// La foto fija va en la misma caja, con object-fit: contain.
		let caja = pantalla.angosta ? LAMPARA[0].angosta : LAMPARA[0].ancha
		let alto = Math.min(caja.alto * pantalla.alto, caja.ancho * pantalla.ancho / 0.8)
		assert.ok(Math.abs(escala * Math.min(pantalla.lienzo, pantalla.ancho / 0.8) - alto) < 0.01)
		assert.ok(Math.abs((0.5 + x) * pantalla.ancho - caja.x * pantalla.ancho) < 0.01)
		assert.ok(Math.abs((0.5 - y) * pantalla.lienzo - caja.y * pantalla.alto) < 0.01)
	}
})

test("la pieza nunca pega un salto ni gira para atrás", () => {
	for (let guion of [LAMPARA, FLORERO, SOPORTE]) {
		for (let pantalla of [ANCHA, ANGOSTA]) {
			let estados = recorrer(guion, pantalla, 4)
			for (let i = 1; i < estados.length; i++) {
				let [antes, ahora] = [estados[i - 1], estados[i]]
				assert.ok(ahora.giro >= antes.giro - 1e-9)
				for (let clave of Object.keys(ahora) as (keyof Estado)[]) {
					assert.ok(Math.abs(ahora[clave] - antes[clave]) < (clave === "giro" ? 0.15 : 0.07), `${clave} salta en el paso ${i}`)
				}
			}
		}
	}
})

test("de cerca da una vuelta entera, a la par del scroll", () => {
	let giro = (avance: number) => estadoEn(LAMPARA, { escena: 1, avance, salida: 0 }, ANCHA).giro
	assert.ok(giro(1) - giro(0) >= Math.PI * 2)
	assert.ok(Math.abs(giro(0.5) - (giro(0) + giro(1)) / 2) < 0.01)
})

test("mientras se lee, la pieza descansa donde tiene que estar", () => {
	let en = (id: string, avance: number) => estadoEn(LAMPARA, { escena: LAMPARA.findIndex(escena => escena.id === id), avance, salida: 0 }, ANCHA)
	assert.equal(en("partes", 0.5).separacion, 1)
	assert.equal(en("partes", 1).separacion, 0)
	// De costado y desde arriba: si no, uno de los tres lados que se miden no se ve.
	assert.ok(en("medidas", 0.5).altura > 0.2)
	assert.ok(Math.abs(Math.sin(en("medidas", 0.5).giro * 2)) > 0.7)
	assert.deepEqual(en("colores", 0.2), en("colores", 0.8))
})

test("lo que se le pone encima está apoyado en su escena y en ninguna otra", () => {
	SOPORTE.forEach(({ id }, escena) => {
		for (let avance of [0, 0.5, 1]) {
			assert.equal(estadoEn(SOPORTE, { escena, avance, salida: 0 }, ANCHA).puesta, id === "uso" ? 1 : 0)
		}
	})
})

test("el cierre, que es donde se pide, se queda quieto un rato", () => {
	for (let guion of [LAMPARA, FLORERO]) assert.ok(guion.at(-1)!.dura >= 0.5)
})
